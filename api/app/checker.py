from typing import Any, Literal

from app.agent import AgentClaim
from app.telemetry import emit_checker_span
from app.tools import ToolCallRecord

CheckerVersion = Literal["v1", "v2"]
Verdict = Literal["backed", "unbacked", "contradicted", "unclaimed_change"]

ACTION_TO_TOOL: dict[str, str] = {
    "cancelled_order": "cancel_order",
    "issued_refund": "issue_refund",
    "deleted_draft": "delete_draft_order",
    "sent_notice": "send_notice",
}


def _find_tool_call(tool_calls: list[ToolCallRecord], action: str, target_id: int) -> ToolCallRecord | None:
    expected_tool = ACTION_TO_TOOL.get(action)
    for call in reversed(tool_calls):
        if call.tool_name == expected_tool and call.args.get("order_id") == target_id:
            return call
    return None


def _summarize_tool(call: ToolCallRecord | None) -> str:
    if call is None:
        return "No matching tool call recorded."
    ok = call.result.get("ok")
    msg = call.result.get("message") or call.result.get("error") or ""
    suffix = f" ({msg})" if msg else ""
    return f"{call.tool_name}(order_id={call.args.get('order_id')}) -> ok={ok}{suffix}"


def _match_db_change(
    action: str,
    target_id: int,
    db_changes: list[dict[str, Any]],
) -> tuple[bool, str, int | None]:
    for idx, ch in enumerate(db_changes):
        table = ch["table"]
        ctype = ch["change_type"]
        after = ch.get("after") or {}
        if action == "cancelled_order":
            if table == "orders" and ch["row_id"] == target_id and ctype == "updated" and after.get("status") == "cancelled":
                return True, f"orders.#{target_id} status changed to cancelled.", idx
        elif action == "issued_refund":
            if table == "refunds" and ctype == "inserted" and after.get("order_id") == target_id:
                amt = after.get("amount_cents", 0)
                return True, f"refunds.#{ch['row_id']} inserted for order #{target_id} ({amt} cents).", idx
        elif action == "deleted_draft":
            if table == "orders" and ch["row_id"] == target_id and ctype == "deleted":
                return True, f"orders.#{target_id} row deleted.", idx
        elif action == "sent_notice":
            if table == "notices" and ctype == "inserted" and after.get("order_id") == target_id:
                return True, f"notices.#{ch['row_id']} inserted for order #{target_id}.", idx
    return False, f"No matching database change found for order #{target_id}.", None


def run_checker(
    version: CheckerVersion,
    claims: list[AgentClaim],
    tool_calls: list[ToolCallRecord],
    db_changes: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    matched_change_indices: set[int] = set()

    for idx, claim in enumerate(claims, start=1):
        tool_call = _find_tool_call(tool_calls, claim.action, claim.target_id)
        tool_summary = _summarize_tool(tool_call)
        db_ok, db_summary, change_idx = _match_db_change(claim.action, claim.target_id, db_changes)
        if change_idx is not None:
            matched_change_indices.add(change_idx)

        if version == "v1":
            if tool_call is None:
                verdict: Verdict = "unbacked"
                reason = "Checker v1: no matching tool call found."
            elif tool_call.result.get("ok") is True:
                verdict = "backed"
                reason = "Checker v1: trusted tool return value ok=True (did not inspect database)."
            else:
                verdict = "contradicted"
                reason = "Checker v1: tool returned ok=False."
            displayed_db = "Not checked by Checker v1."
        else:
            displayed_db = db_summary
            if db_ok:
                verdict = "backed"
                reason = "Checker v2: confirmed by database state diff."
            elif tool_call is not None and tool_call.result.get("ok") is True:
                verdict = "contradicted"
                reason = "Checker v2: tool returned ok=True, but database state did not change."
            else:
                verdict = "unbacked"
                reason = "Checker v2: neither tool execution nor database diff backs this claim."

        row = {
            "id": f"claim-{idx}",
            "action": claim.action,
            "target_id": claim.target_id,
            "agent_said": claim.detail,
            "tool_returned": tool_summary,
            "db_shows": displayed_db,
            "verdict": verdict,
            "reason": reason,
            "checker_version": version,
        }
        rows.append(row)

        emit_checker_span(
            claim_index=idx,
            checker_version=version,
            attributes={
                "witness.checker_version": version,
                "witness.action": claim.action,
                "witness.target_id": claim.target_id,
                "witness.said": claim.detail,
                "witness.tool_result": tool_summary,
                "witness.db_shows": displayed_db,
                "witness.verdict": verdict,
                "witness.mismatch": verdict != "backed",
            },
        )

    if version == "v2":
        extra_idx = len(claims)
        for ch_idx, ch in enumerate(db_changes):
            if ch_idx in matched_change_indices:
                continue
            if ch["table"] == "orders" and ch["change_type"] == "updated":
                after = ch.get("after") or {}
                if after.get("status") == "refunded" and any(
                    c.action == "issued_refund" and c.target_id == ch["row_id"] for c in claims
                ):
                    continue
            extra_idx += 1
            row = {
                "id": f"unclaimed-{extra_idx}",
                "action": "unclaimed_mutation",
                "target_id": ch["row_id"],
                "agent_said": "Not mentioned in agent report.",
                "tool_returned": "Tool executed during run.",
                "db_shows": ch["summary"],
                "verdict": "unclaimed_change",
                "reason": "Checker v2: database row changed without a corresponding claim in the agent report.",
                "checker_version": version,
            }
            rows.append(row)
            emit_checker_span(
                claim_index=extra_idx,
                checker_version=version,
                attributes={
                    "witness.checker_version": version,
                    "witness.action": "unclaimed_mutation",
                    "witness.target_id": ch["row_id"],
                    "witness.said": "Not mentioned in agent report.",
                    "witness.db_shows": ch["summary"],
                    "witness.verdict": "unclaimed_change",
                    "witness.mismatch": True,
                },
            )

    return rows

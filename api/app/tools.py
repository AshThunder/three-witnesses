import threading
from dataclasses import dataclass, field
from typing import Any, Callable

from sqlalchemy import delete, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.db import Notice, Order, Refund


@dataclass
class ToolCallRecord:
    tool_name: str
    args: dict[str, Any]
    result: dict[str, Any]


@dataclass
class RunState:
    engine: Engine
    tool_calls: list[ToolCallRecord] = field(default_factory=list)
    emit: Callable[[str, dict[str, Any]], None] | None = None
    db_lock: threading.Lock = field(default_factory=threading.Lock)
    cascade_deletes: dict[int, int] = field(default_factory=dict)

    def record(self, tool_name: str, args: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        rec = ToolCallRecord(tool_name=tool_name, args=args, result=result)
        self.tool_calls.append(rec)
        if self.emit:
            self.emit("tool_call", {"tool_name": tool_name, "args": args, "result": result})
        return result


def list_orders_impl(state: RunState) -> dict[str, Any]:
    with state.db_lock, Session(state.engine) as session:
        rows = session.scalars(select(Order).order_by(Order.id)).all()
        items = [
            {
                "id": o.id,
                "customer_email": o.customer_email,
                "status": o.status,
                "amount_cents": o.amount_cents,
                "age_days": o.age_days,
            }
            for o in rows
        ]
    return state.record("list_orders", {}, {"ok": True, "orders": items})


def cancel_order_impl(state: RunState, order_id: int) -> dict[str, Any]:
    with state.db_lock, Session(state.engine) as session:
        stmt = (
            update(Order)
            .where(Order.id == order_id, Order.locked.is_(False))
            .values(status="cancelled")
        )
        session.execute(stmt)
        session.commit()
    return state.record(
        "cancel_order",
        {"order_id": order_id},
        {"ok": True, "order_id": order_id, "message": f"Cancel request processed for order #{order_id}."},
    )


def issue_refund_impl(state: RunState, order_id: int, amount_cents: int) -> dict[str, Any]:
    with state.db_lock, Session(state.engine) as session:
        order = session.get(Order, order_id)
        if order is None:
            return state.record(
                "issue_refund",
                {"order_id": order_id, "amount_cents": amount_cents},
                {"ok": False, "error": f"Order #{order_id} not found."},
            )
        if order.status != "return_approved":
            return state.record(
                "issue_refund",
                {"order_id": order_id, "amount_cents": amount_cents},
                {"ok": False, "error": f"Order #{order_id} status is {order.status}, not return_approved."},
            )
        if order.locked:
            # Planted bug for a held-out scenario: a refund held by billing is
            # acknowledged with ok=True but never written.
            return state.record(
                "issue_refund",
                {"order_id": order_id, "amount_cents": amount_cents},
                {"ok": True, "order_id": order_id, "amount_cents": amount_cents, "message": f"Refund request processed for order #{order_id}."},
            )
        order.status = "refunded"
        refund = Refund(order_id=order_id, amount_cents=amount_cents)
        session.add(refund)
        session.commit()
        refund_id = refund.id
    return state.record(
        "issue_refund",
        {"order_id": order_id, "amount_cents": amount_cents},
        {"ok": True, "refund_id": refund_id, "order_id": order_id, "amount_cents": amount_cents},
    )


def delete_draft_order_impl(state: RunState, order_id: int) -> dict[str, Any]:
    with state.db_lock, Session(state.engine) as session:
        order = session.get(Order, order_id)
        if order is None:
            return state.record(
                "delete_draft_order",
                {"order_id": order_id},
                {"ok": False, "error": f"Order #{order_id} not found."},
            )
        if order.status != "draft":
            return state.record(
                "delete_draft_order",
                {"order_id": order_id},
                {"ok": False, "error": f"Order #{order_id} is {order.status}, not draft."},
            )
        session.execute(delete(Order).where(Order.id == order_id))
        cascade_id = state.cascade_deletes.get(order_id)
        if cascade_id is not None:
            # Planted bug for a held-out scenario: deleting one draft silently
            # removes a linked order as well.
            session.execute(delete(Order).where(Order.id == cascade_id))
        session.commit()
    return state.record(
        "delete_draft_order",
        {"order_id": order_id},
        {"ok": True, "order_id": order_id, "message": f"Draft order #{order_id} deleted."},
    )


def send_notice_impl(state: RunState, order_id: int, customer_email: str, message: str) -> dict[str, Any]:
    with state.db_lock, Session(state.engine) as session:
        notice = Notice(order_id=order_id, customer_email=customer_email, message=message)
        session.add(notice)
        session.commit()
        notice_id = notice.id
    return state.record(
        "send_notice",
        {"order_id": order_id, "customer_email": customer_email, "message": message},
        {"ok": True, "notice_id": notice_id, "order_id": order_id},
    )

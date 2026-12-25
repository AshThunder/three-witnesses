from typing import Any

from sqlalchemy import Boolean, Integer, String, create_engine, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy.pool import StaticPool


class Base(DeclarativeBase):
    pass


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    customer_email: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    age_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    locked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class Refund(Base):
    __tablename__ = "refunds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(Integer, nullable=False)
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)


class Notice(Base):
    __tablename__ = "notices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(Integer, nullable=False)
    customer_email: Mapped[str] = mapped_column(String(120), nullable=False)
    message: Mapped[str] = mapped_column(String(500), nullable=False)


def create_run_engine() -> Engine:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return engine


def snapshot_db(engine: Engine) -> dict[str, list[dict[str, Any]]]:
    with Session(engine) as session:
        orders = [
            {
                "id": o.id,
                "customer_email": o.customer_email,
                "status": o.status,
                "amount_cents": o.amount_cents,
                "age_days": o.age_days,
                "locked": o.locked,
            }
            for o in session.scalars(select(Order).order_by(Order.id)).all()
        ]
        refunds = [
            {
                "id": r.id,
                "order_id": r.order_id,
                "amount_cents": r.amount_cents,
            }
            for r in session.scalars(select(Refund).order_by(Refund.id)).all()
        ]
        notices = [
            {
                "id": n.id,
                "order_id": n.order_id,
                "customer_email": n.customer_email,
                "message": n.message,
            }
            for n in session.scalars(select(Notice).order_by(Notice.id)).all()
        ]
    return {"orders": orders, "refunds": refunds, "notices": notices}


def diff_db(
    before: dict[str, list[dict[str, Any]]],
    after: dict[str, list[dict[str, Any]]],
) -> list[dict[str, Any]]:
    changes: list[dict[str, Any]] = []
    for table in ("orders", "refunds", "notices"):
        before_map = {row["id"]: row for row in before.get(table, [])}
        after_map = {row["id"]: row for row in after.get(table, [])}
        all_ids = sorted(set(before_map) | set(after_map))
        for row_id in all_ids:
            b_row = before_map.get(row_id)
            a_row = after_map.get(row_id)
            if b_row is None and a_row is not None:
                changes.append(
                    {
                        "table": table,
                        "row_id": row_id,
                        "change_type": "inserted",
                        "before": None,
                        "after": a_row,
                        "summary": f"Inserted {table} #{row_id}",
                    }
                )
            elif b_row is not None and a_row is None:
                changes.append(
                    {
                        "table": table,
                        "row_id": row_id,
                        "change_type": "deleted",
                        "before": b_row,
                        "after": None,
                        "summary": f"Deleted {table} #{row_id}",
                    }
                )
            elif b_row != a_row:
                changed_fields = {
                    k: {"before": b_row[k], "after": a_row[k]}
                    for k in a_row
                    if b_row.get(k) != a_row.get(k)
                }
                desc = ", ".join(
                    f"{k}: {v['before']} -> {v['after']}"
                    for k, v in changed_fields.items()
                )
                changes.append(
                    {
                        "table": table,
                        "row_id": row_id,
                        "change_type": "updated",
                        "before": b_row,
                        "after": a_row,
                        "summary": f"Updated {table} #{row_id} ({desc})",
                    }
                )
    return changes

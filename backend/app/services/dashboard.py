"""
Dashboard aggregation queries.
"""

from datetime import datetime
from decimal import Decimal
from sqlalchemy import select, func, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.transaction import Transaction
from app.models.account import Account
from app.models.category import Category, Subcategory


def _base_filter(
    query,
    from_date: datetime | None,
    to_date: datetime | None,
    account_ids: list[int] | None,
    exclude_transfers: bool,
):
    if from_date:
        query = query.where(Transaction.transacted_at >= from_date)
    if to_date:
        query = query.where(Transaction.transacted_at <= to_date)
    if account_ids:
        query = query.where(Transaction.account_id.in_(account_ids))
    if exclude_transfers:
        query = query.where(Transaction.is_transfer == False)  # noqa: E712
    return query


async def get_summary(
    session: AsyncSession,
    from_date: datetime | None,
    to_date: datetime | None,
    account_ids: list[int] | None,
    exclude_transfers: bool,
) -> dict:
    income_expr = func.coalesce(
        func.sum(case((Transaction.is_income == True, Transaction.amount), else_=0)),  # noqa: E712
        Decimal("0"),
    )
    expense_expr = func.coalesce(
        func.sum(case((Transaction.is_income == False, func.abs(Transaction.amount)), else_=0)),  # noqa: E712
        Decimal("0"),
    )

    stmt = select(income_expr.label("income"), expense_expr.label("expenses"))
    stmt = _base_filter(stmt, from_date, to_date, account_ids, exclude_transfers)

    result = await session.execute(stmt)
    row = result.one()
    income = row.income or Decimal("0")
    expenses = row.expenses or Decimal("0")
    balance = income - expenses
    savings_rate = float(balance / income) if income > 0 else None

    return {
        "total_income": income,
        "total_expenses": expenses,
        "balance": balance,
        "savings_rate": savings_rate,
    }


async def get_monthly(
    session: AsyncSession,
    from_date: datetime | None,
    to_date: datetime | None,
    account_ids: list[int] | None,
    exclude_transfers: bool,
) -> list[dict]:
    month_expr = func.to_char(Transaction.transacted_at, "YYYY-MM").label("month")
    income_expr = func.coalesce(
        func.sum(case((Transaction.is_income == True, Transaction.amount), else_=0)),  # noqa: E712
        Decimal("0"),
    ).label("income")
    expense_expr = func.coalesce(
        func.sum(case((Transaction.is_income == False, func.abs(Transaction.amount)), else_=0)),  # noqa: E712
        Decimal("0"),
    ).label("expenses")

    stmt = select(month_expr, income_expr, expense_expr).group_by(month_expr).order_by(month_expr)
    stmt = _base_filter(stmt, from_date, to_date, account_ids, exclude_transfers)

    result = await session.execute(stmt)
    return [{"month": r.month, "income": r.income, "expenses": r.expenses} for r in result]


async def get_by_category(
    session: AsyncSession,
    from_date: datetime | None,
    to_date: datetime | None,
    account_ids: list[int] | None,
    is_income: bool | None,
    exclude_transfers: bool,
) -> list[dict]:
    stmt = (
        select(
            Category.id.label("cat_id"),
            Category.name.label("cat_name"),
            Category.color.label("cat_color"),
            Subcategory.id.label("sub_id"),
            Subcategory.name.label("sub_name"),
            func.sum(func.abs(Transaction.amount)).label("total"),
        )
        .join(Category, Transaction.category_id == Category.id, isouter=True)
        .join(Subcategory, Transaction.subcategory_id == Subcategory.id, isouter=True)
        .group_by(Category.id, Category.name, Category.color, Subcategory.id, Subcategory.name)
        .order_by(func.sum(func.abs(Transaction.amount)).desc())
    )
    stmt = _base_filter(stmt, from_date, to_date, account_ids, exclude_transfers)
    if is_income is not None:
        stmt = stmt.where(Transaction.is_income == is_income)

    result = await session.execute(stmt)
    rows = result.all()

    # Build nested structure
    cat_map: dict[int, dict] = {}
    for r in rows:
        if r.cat_id not in cat_map:
            cat_map[r.cat_id] = {
                "id": r.cat_id,
                "name": r.cat_name,
                "color": r.cat_color,
                "total": Decimal("0"),
                "subcategories": [],
            }
        cat_map[r.cat_id]["total"] += r.total or Decimal("0")
        if r.sub_id:
            cat_map[r.cat_id]["subcategories"].append({
                "id": r.sub_id,
                "name": r.sub_name,
                "total": r.total,
            })

    return sorted(cat_map.values(), key=lambda x: x["total"], reverse=True)


async def get_trend(
    session: AsyncSession,
    from_date: datetime | None,
    to_date: datetime | None,
    account_ids: list[int] | None,
    granularity: str,
    exclude_transfers: bool,
) -> list[dict]:
    fmt_map = {"day": "YYYY-MM-DD", "week": "IYYY-IW", "month": "YYYY-MM"}
    fmt = fmt_map.get(granularity, "YYYY-MM")
    period_expr = func.to_char(Transaction.transacted_at, fmt).label("period")

    income_expr = func.coalesce(
        func.sum(case((Transaction.is_income == True, Transaction.amount), else_=0)),  # noqa: E712
        Decimal("0"),
    ).label("income")
    expense_expr = func.coalesce(
        func.sum(case((Transaction.is_income == False, func.abs(Transaction.amount)), else_=0)),  # noqa: E712
        Decimal("0"),
    ).label("expenses")

    stmt = select(period_expr, income_expr, expense_expr).group_by(period_expr).order_by(period_expr)
    stmt = _base_filter(stmt, from_date, to_date, account_ids, exclude_transfers)

    result = await session.execute(stmt)
    return [{"period": r.period, "income": r.income, "expenses": r.expenses} for r in result]


async def get_by_account(
    session: AsyncSession,
    from_date: datetime | None,
    to_date: datetime | None,
    exclude_transfers: bool,
) -> list[dict]:
    income_expr = func.coalesce(
        func.sum(case((Transaction.is_income == True, Transaction.amount), else_=0)),  # noqa: E712
        Decimal("0"),
    ).label("income")
    expense_expr = func.coalesce(
        func.sum(case((Transaction.is_income == False, func.abs(Transaction.amount)), else_=0)),  # noqa: E712
        Decimal("0"),
    ).label("expenses")

    stmt = (
        select(Account.id, Account.name, income_expr, expense_expr)
        .join(Transaction, Transaction.account_id == Account.id)
        .group_by(Account.id, Account.name)
        .order_by(Account.name)
    )
    stmt = _base_filter(stmt, from_date, to_date, None, exclude_transfers)

    result = await session.execute(stmt)
    return [
        {
            "id": r.id,
            "name": r.name,
            "income": r.income,
            "expenses": r.expenses,
            "balance": r.income - r.expenses,
        }
        for r in result
    ]

from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.account import Account
from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.reference import AccountOut, CategoryOut
from app.schemas.categories import CategoriesTransactionsOut

router = APIRouter(tags=["reference"])


@router.get("/accounts", response_model=list[AccountOut])
async def list_accounts(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Account).order_by(Account.name))
    return result.scalars().all()


@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Category)
        .options(selectinload(Category.subcategories))
        .order_by(Category.name)
    )
    return result.scalars().all()


@router.get("/categories/transactions", response_model=CategoriesTransactionsOut)
async def category_transactions(
    from_date: datetime | None = Query(None, alias="from"),
    to_date: datetime | None = Query(None, alias="to"),
    account_ids: list[int] | None = Query(None),
    exclude_transfers: bool = Query(True),
    income: bool | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Transaction)
        .options(
            selectinload(Transaction.category),
            selectinload(Transaction.subcategory),
        )
        .order_by(Transaction.transacted_at.desc())
    )

    if from_date:
        stmt = stmt.where(Transaction.transacted_at >= from_date)
    if to_date:
        stmt = stmt.where(Transaction.transacted_at <= to_date)
    if account_ids:
        stmt = stmt.where(Transaction.account_id.in_(account_ids))
    if exclude_transfers:
        stmt = stmt.where(Transaction.is_transfer == False)  # noqa: E712
    if income is not None:
        stmt = stmt.where(Transaction.is_income == income)

    result = await db.execute(stmt)
    transactions = result.scalars().all()

    categories_map: dict[int, dict] = {}
    uncategorized: list[dict] = []

    for tx in transactions:
        brief = {
            "id": tx.id,
            "title": tx.title,
            "transacted_at": tx.transacted_at,
            "amount": float(tx.amount),
            "is_income": tx.is_income,
            "subcategory_name": tx.subcategory.name if tx.subcategory else None,
            "emoji": tx.emoji,
        }
        if tx.category_id is None:
            uncategorized.append(brief)
        else:
            cat_id = tx.category_id
            if cat_id not in categories_map:
                categories_map[cat_id] = {
                    "id": cat_id,
                    "name": tx.category.name,
                    "color": tx.category.color,
                    "icon": tx.category.icon,
                    "total": 0.0,
                    "transactions": [],
                }
            categories_map[cat_id]["total"] += abs(float(tx.amount))
            categories_map[cat_id]["transactions"].append(brief)

    categories = sorted(
        categories_map.values(), key=lambda c: c["total"], reverse=True
    )

    return {"categories": categories, "uncategorized": uncategorized}

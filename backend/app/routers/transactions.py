from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select, func, or_, case
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.transaction import Transaction
from app.models.account import Account
from app.models.category import Category, Subcategory
from app.schemas.transaction import TransactionOut, TransactionPatch, TransactionList

router = APIRouter(tags=["transactions"])


def _build_tx_out(tx: Transaction) -> dict:
    return {
        "id": tx.id,
        "account_id": tx.account_id,
        "account_name": tx.account.name if tx.account else "",
        "amount": tx.amount,
        "currency": tx.currency,
        "title": tx.title,
        "note": tx.note,
        "transacted_at": tx.transacted_at,
        "is_income": tx.is_income,
        "special_type": tx.special_type,
        "category_id": tx.category_id,
        "category_name": tx.category.name if tx.category else None,
        "subcategory_id": tx.subcategory_id,
        "subcategory_name": tx.subcategory.name if tx.subcategory else None,
        "emoji": tx.emoji,
        "is_transfer": tx.is_transfer,
    }


@router.get("/transactions", response_model=TransactionList)
async def list_transactions(
    from_date: datetime | None = Query(None, alias="from"),
    to_date: datetime | None = Query(None, alias="to"),
    account_ids: list[int] | None = Query(None),
    category_ids: list[int] | None = Query(None),
    subcategory_ids: list[int] | None = Query(None),
    income: bool | None = Query(None),
    exclude_transfers: bool = Query(False),
    search: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    sort_by: str = Query("transacted_at"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    db: AsyncSession = Depends(get_db),
):
    valid_sort = {"transacted_at", "amount", "title", "account_id"}
    if sort_by not in valid_sort:
        sort_by = "transacted_at"

    col = getattr(Transaction, sort_by)
    order = col.desc() if sort_dir == "desc" else col.asc()

    # Base query with filters only (no selectinload, no order) — used for count+totals
    base = select(Transaction)
    if from_date:
        base = base.where(Transaction.transacted_at >= from_date)
    if to_date:
        base = base.where(Transaction.transacted_at <= to_date)
    if account_ids:
        base = base.where(Transaction.account_id.in_(account_ids))
    if category_ids:
        base = base.where(Transaction.category_id.in_(category_ids))
    if subcategory_ids:
        base = base.where(Transaction.subcategory_id.in_(subcategory_ids))
    if income is not None:
        base = base.where(Transaction.is_income == income)
    if exclude_transfers:
        base = base.where(Transaction.is_transfer == False)  # noqa: E712
    if search:
        pattern = f"%{search}%"
        base = base.where(
            or_(Transaction.title.ilike(pattern), Transaction.note.ilike(pattern))
        )

    # Count + totals in a single query on the filtered subquery
    sub = base.subquery()
    summary_row = (await db.execute(
        select(
            func.count().label("cnt"),
            func.coalesce(func.sum(
                case((sub.c.is_income == True, func.abs(sub.c.amount)), else_=0)  # noqa: E712
            ), 0).label("income"),
            func.coalesce(func.sum(
                case((sub.c.is_income == False, func.abs(sub.c.amount)), else_=0)  # noqa: E712
            ), 0).label("expenses"),
        ).select_from(sub)
    )).one()
    total = summary_row.cnt
    total_income = float(summary_row.income)
    total_expenses = float(summary_row.expenses)

    # Item query with eager loading, order, pagination
    stmt = (
        base
        .options(
            selectinload(Transaction.account),
            selectinload(Transaction.category),
            selectinload(Transaction.subcategory),
        )
        .order_by(order)
    )

    offset = (page - 1) * page_size
    result = await db.execute(stmt.offset(offset).limit(page_size))
    items = [_build_tx_out(tx) for tx in result.scalars().all()]

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "balance": total_income - total_expenses,
    }


@router.get("/transactions/{tx_id}", response_model=TransactionOut)
async def get_transaction(tx_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Transaction)
        .options(
            selectinload(Transaction.account),
            selectinload(Transaction.category),
            selectinload(Transaction.subcategory),
        )
        .where(Transaction.id == tx_id)
    )
    tx = result.scalar_one_or_none()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return _build_tx_out(tx)


@router.patch("/transactions/{tx_id}", response_model=TransactionOut)
async def patch_transaction(
    tx_id: int, body: TransactionPatch, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Transaction)
        .options(
            selectinload(Transaction.account),
            selectinload(Transaction.category),
            selectinload(Transaction.subcategory),
        )
        .where(Transaction.id == tx_id)
    )
    tx = result.scalar_one_or_none()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(tx, field, value)

    await db.commit()
    await db.refresh(tx)
    return _build_tx_out(tx)

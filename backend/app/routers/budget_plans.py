from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy import select, delete, func as sqlfunc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.budget_plan import BudgetPlan
from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.budget_plan import PlanMonthIn, PlanMonthOut

router = APIRouter(prefix="/plans", tags=["plans"])


async def _build_response(year: int, month: int, db: AsyncSession) -> PlanMonthOut:
    """Merge saved budgets with actual spending for the month.

    Returns a line for every category that has either a saved budget OR real
    spending in the selected month — whichever comes first.
    """
    from_dt = datetime(year, month, 1)
    to_dt   = datetime(year + 1, 1, 1) if month == 12 else datetime(year, month + 1, 1)

    # --- saved budgets ---------------------------------------------------
    plans_result = await db.execute(
        select(BudgetPlan, Category.name, Category.color)
        .join(Category, BudgetPlan.category_id == Category.id)
        .where(BudgetPlan.year == year, BudgetPlan.month == month)
    )
    # {category_id: (BudgetPlan, name, color)}
    plan_map: dict[int, tuple] = {
        bp.category_id: (bp, name, color)
        for bp, name, color in plans_result.all()
    }

    # --- actual spending, joined with category info ----------------------
    actuals_result = await db.execute(
        select(
            Transaction.category_id,
            Category.name,
            Category.color,
            sqlfunc.sum(sqlfunc.abs(Transaction.amount)).label("total"),
        )
        .join(Category, Transaction.category_id == Category.id)
        .where(
            Transaction.transacted_at >= from_dt,
            Transaction.transacted_at < to_dt,
            Transaction.is_income   == False,   # noqa: E712
            Transaction.is_transfer == False,   # noqa: E712
            Transaction.category_id.isnot(None),
        )
        .group_by(Transaction.category_id, Category.name, Category.color)
    )
    # {category_id: (total, name, color)}
    actual_map: dict[int, tuple] = {
        cat_id: (float(total), name, color)
        for cat_id, name, color, total in actuals_result.all()
    }

    # --- merge: union of planned + actual categories --------------------
    all_ids = set(plan_map) | set(actual_map)

    lines = []
    for cat_id in all_ids:
        # budget info
        if cat_id in plan_map:
            bp, cat_name, cat_color = plan_map[cat_id]
            planned = float(bp.amount)
            note    = bp.note
        else:
            _, cat_name, cat_color = actual_map[cat_id]
            planned = 0.0
            note    = None

        # actual info
        actual = actual_map[cat_id][0] if cat_id in actual_map else 0.0

        lines.append({
            "category_id":   cat_id,
            "category_name": cat_name,
            "color":         cat_color,
            "planned":       planned,
            "actual":        actual,
            "note":          note,
        })

    lines.sort(key=lambda l: l["category_name"] or "")

    return PlanMonthOut(
        year=year,
        month=month,
        lines=lines,
        total_planned=sum(l["planned"] for l in lines),
        total_actual=sum(l["actual"]  for l in lines),
    )


@router.get("/{year}/{month}", response_model=PlanMonthOut)
async def get_plan(year: int, month: int, db: AsyncSession = Depends(get_db)):
    return await _build_response(year, month, db)


@router.put("/{year}/{month}", response_model=PlanMonthOut)
async def save_plan(
    year: int, month: int, body: PlanMonthIn, db: AsyncSession = Depends(get_db)
):
    await db.execute(
        delete(BudgetPlan).where(BudgetPlan.year == year, BudgetPlan.month == month)
    )
    for line in body.lines:
        if line.amount > 0:
            db.add(BudgetPlan(
                year=year,
                month=month,
                category_id=line.category_id,
                amount=line.amount,
                note=line.note,
            ))
    await db.commit()
    return await _build_response(year, month, db)

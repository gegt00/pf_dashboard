from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.dashboard import (
    SummaryOut, MonthlyOut, CategoryBreakdownOut, TrendOut, AccountBreakdownOut
)
from app.services import dashboard as svc

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def common_params(
    from_date: datetime | None = Query(None, alias="from"),
    to_date: datetime | None = Query(None, alias="to"),
    account_ids: list[int] | None = Query(None),
    exclude_transfers: bool = Query(True),
):
    return {
        "from_date": from_date,
        "to_date": to_date,
        "account_ids": account_ids,
        "exclude_transfers": exclude_transfers,
    }


@router.get("/summary", response_model=SummaryOut)
async def summary(
    params: dict = Depends(common_params),
    db: AsyncSession = Depends(get_db),
):
    return await svc.get_summary(db, **params)


@router.get("/monthly", response_model=MonthlyOut)
async def monthly(
    params: dict = Depends(common_params),
    db: AsyncSession = Depends(get_db),
):
    items = await svc.get_monthly(db, **params)
    return {"items": items}


@router.get("/by-category", response_model=CategoryBreakdownOut)
async def by_category(
    income: bool | None = Query(None),
    params: dict = Depends(common_params),
    db: AsyncSession = Depends(get_db),
):
    items = await svc.get_by_category(db, **params, is_income=income)
    return {"items": items}


@router.get("/trend", response_model=TrendOut)
async def trend(
    granularity: str = Query("month", pattern="^(day|week|month)$"),
    params: dict = Depends(common_params),
    db: AsyncSession = Depends(get_db),
):
    items = await svc.get_trend(db, **params, granularity=granularity)
    return {"items": items}


@router.get("/by-account", response_model=AccountBreakdownOut)
async def by_account(
    from_date: datetime | None = Query(None, alias="from"),
    to_date: datetime | None = Query(None, alias="to"),
    exclude_transfers: bool = Query(True),
    db: AsyncSession = Depends(get_db),
):
    items = await svc.get_by_account(db, from_date, to_date, exclude_transfers)
    return {"items": items}

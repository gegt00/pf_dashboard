from pydantic import BaseModel


class PlanLineIn(BaseModel):
    category_id: int
    amount: float
    note: str | None = None


class PlanLineOut(BaseModel):
    category_id: int
    category_name: str
    color: str | None
    planned: float
    actual: float
    note: str | None


class PlanMonthIn(BaseModel):
    lines: list[PlanLineIn]


class PlanMonthOut(BaseModel):
    year: int
    month: int
    lines: list[PlanLineOut]
    total_planned: float
    total_actual: float

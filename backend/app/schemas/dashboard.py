from pydantic import BaseModel


class SummaryOut(BaseModel):
    total_income: float
    total_expenses: float
    balance: float
    savings_rate: float | None


class MonthlyPoint(BaseModel):
    month: str
    income: float
    expenses: float


class MonthlyOut(BaseModel):
    items: list[MonthlyPoint]


class SubcategoryTotal(BaseModel):
    id: int
    name: str
    total: float


class CategoryTotal(BaseModel):
    id: int
    name: str
    color: str | None
    total: float
    subcategories: list[SubcategoryTotal] = []


class CategoryBreakdownOut(BaseModel):
    items: list[CategoryTotal]


class TrendPoint(BaseModel):
    period: str
    income: float
    expenses: float


class TrendOut(BaseModel):
    items: list[TrendPoint]


class AccountTotal(BaseModel):
    id: int
    name: str
    income: float
    expenses: float
    balance: float


class AccountBreakdownOut(BaseModel):
    items: list[AccountTotal]

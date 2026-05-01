from datetime import datetime
from pydantic import BaseModel


class TxBrief(BaseModel):
    id: int
    title: str | None
    transacted_at: datetime
    amount: float
    is_income: bool
    subcategory_name: str | None
    emoji: str | None


class CategoryWithTransactions(BaseModel):
    id: int
    name: str
    color: str | None
    icon: str | None
    total: float
    transactions: list[TxBrief]


class CategoriesTransactionsOut(BaseModel):
    categories: list[CategoryWithTransactions]
    uncategorized: list[TxBrief]

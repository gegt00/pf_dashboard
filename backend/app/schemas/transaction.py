from datetime import datetime
from pydantic import BaseModel


class TransactionOut(BaseModel):
    id: int
    account_id: int
    account_name: str
    amount: float
    currency: str
    title: str | None
    note: str | None
    transacted_at: datetime
    is_income: bool
    special_type: str | None
    category_id: int | None
    category_name: str | None
    subcategory_id: int | None
    subcategory_name: str | None
    emoji: str | None
    is_transfer: bool

    model_config = {"from_attributes": True}


class TransactionPatch(BaseModel):
    title: str | None = None
    note: str | None = None
    category_id: int | None = None
    is_transfer: bool | None = None


class TransactionList(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    page_size: int
    total_income: float = 0.0
    total_expenses: float = 0.0
    balance: float = 0.0

from datetime import datetime
from pydantic import BaseModel


class ImportRunOut(BaseModel):
    id: int
    filename: str
    rows_total: int
    rows_inserted: int
    rows_skipped: int
    rows_errored: int
    started_at: datetime
    finished_at: datetime | None
    status: str

    model_config = {"from_attributes": True}


class ImportRunList(BaseModel):
    items: list[ImportRunOut]
    total: int

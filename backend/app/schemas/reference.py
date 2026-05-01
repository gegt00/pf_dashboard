from pydantic import BaseModel


class SubcategoryOut(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}


class CategoryOut(BaseModel):
    id: int
    name: str
    color: str | None
    icon: str | None
    subcategories: list[SubcategoryOut] = []

    model_config = {"from_attributes": True}


class AccountOut(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}

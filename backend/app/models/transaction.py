from datetime import datetime
from decimal import Decimal
from sqlalchemy import String, Boolean, Numeric, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        Index("idx_tx_transacted_at", "transacted_at"),
        Index("idx_tx_account", "account_id"),
        Index("idx_tx_category", "category_id"),
        Index("idx_tx_is_income", "is_income"),
        Index(
            "idx_tx_dashboard",
            "transacted_at", "is_transfer", "is_income",
            postgresql_where="is_transfer = FALSE",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(15, 4), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="EUR")
    title: Mapped[str | None] = mapped_column(String(255))
    note: Mapped[str | None] = mapped_column(String(1000))
    transacted_at: Mapped[datetime] = mapped_column(nullable=False)
    is_income: Mapped[bool] = mapped_column(Boolean, nullable=False)
    special_type: Mapped[str | None] = mapped_column(String(50))
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    subcategory_id: Mapped[int | None] = mapped_column(ForeignKey("subcategories.id"))
    emoji: Mapped[str | None] = mapped_column(String(10))
    budget: Mapped[str | None] = mapped_column(String(100))
    objective: Mapped[str | None] = mapped_column(String(100))
    is_transfer: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    import_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    imported_at: Mapped[datetime] = mapped_column(server_default=func.now())

    account: Mapped["Account"] = relationship(back_populates="transactions")
    category: Mapped["Category | None"] = relationship(back_populates="transactions")
    subcategory: Mapped["Subcategory | None"] = relationship(back_populates="transactions")

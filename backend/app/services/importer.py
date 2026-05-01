"""
Orchestrates the CSV import:
  1. Upsert accounts and categories (lookup tables)
  2. Bulk-insert transactions with ON CONFLICT DO NOTHING for deduplication
  3. Update the ImportRun audit record
"""

from datetime import datetime

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.models.account import Account
from app.models.category import Category, Subcategory
from app.models.transaction import Transaction
from app.models.import_run import ImportRun


BATCH_SIZE = 500


async def _upsert_account(session: AsyncSession, name: str) -> int:
    stmt = pg_insert(Account).values(name=name)
    stmt = stmt.on_conflict_do_nothing(index_elements=["name"])
    await session.execute(stmt)
    result = await session.execute(select(Account.id).where(Account.name == name))
    return result.scalar_one()


async def _upsert_category(
    session: AsyncSession, name: str, color: str | None, icon: str | None
) -> int:
    stmt = pg_insert(Category).values(name=name, color=color, icon=icon)
    stmt = stmt.on_conflict_do_update(
        index_elements=["name"],
        set_={
            "color": text("COALESCE(EXCLUDED.color, categories.color)"),
            "icon": text("COALESCE(EXCLUDED.icon, categories.icon)"),
        },
    )
    await session.execute(stmt)
    result = await session.execute(select(Category.id).where(Category.name == name))
    return result.scalar_one()


async def _upsert_subcategory(
    session: AsyncSession, category_id: int, name: str
) -> int:
    stmt = pg_insert(Subcategory).values(category_id=category_id, name=name)
    stmt = stmt.on_conflict_do_nothing(index_elements=["category_id", "name"])
    await session.execute(stmt)
    result = await session.execute(
        select(Subcategory.id).where(
            Subcategory.category_id == category_id, Subcategory.name == name
        )
    )
    return result.scalar_one()


async def import_rows(
    session: AsyncSession,
    rows: list[dict],
    parse_errors: list[str],
    run_id: int,
    filename: str,
) -> None:
    """Process parsed rows and update the ImportRun record."""
    rows_inserted = 0
    rows_skipped = 0
    rows_errored = len(parse_errors)

    # Cache lookups within this import to avoid N+1 queries
    account_cache: dict[str, int] = {}
    category_cache: dict[str, int] = {}
    subcategory_cache: dict[tuple[int, str], int] = {}

    for batch_start in range(0, len(rows), BATCH_SIZE):
        batch = rows[batch_start : batch_start + BATCH_SIZE]
        tx_values: list[dict] = []

        for row in batch:
            try:
                # Resolve account
                acc_name = row["account"]
                if acc_name not in account_cache:
                    account_cache[acc_name] = await _upsert_account(session, acc_name)
                account_id = account_cache[acc_name]

                # Resolve category
                category_id: int | None = None
                if row["category_name"]:
                    cat_key = row["category_name"]
                    if cat_key not in category_cache:
                        category_cache[cat_key] = await _upsert_category(
                            session, cat_key, row["color"], row["icon"]
                        )
                    category_id = category_cache[cat_key]

                # Resolve subcategory
                subcategory_id: int | None = None
                if row["subcategory_name"] and category_id is not None:
                    sub_key = (category_id, row["subcategory_name"])
                    if sub_key not in subcategory_cache:
                        subcategory_cache[sub_key] = await _upsert_subcategory(
                            session, category_id, row["subcategory_name"]
                        )
                    subcategory_id = subcategory_cache[sub_key]

                tx_values.append({
                    "account_id": account_id,
                    "amount": row["amount"],
                    "currency": row["currency"],
                    "title": row["title"],
                    "note": row["note"],
                    "transacted_at": row["transacted_at"],
                    "is_income": row["is_income"],
                    "special_type": row["special_type"],
                    "category_id": category_id,
                    "subcategory_id": subcategory_id,
                    "emoji": row["emoji"],
                    "budget": row["budget"],
                    "objective": row["objective"],
                    "is_transfer": row["is_transfer"],
                    "import_hash": row["import_hash"],
                })
            except Exception as exc:
                rows_errored += 1
                # Continue processing remaining rows

        if tx_values:
            stmt = pg_insert(Transaction).values(tx_values)
            stmt = stmt.on_conflict_do_nothing(index_elements=["import_hash"])
            result = await session.execute(stmt)
            inserted_count = result.rowcount
            rows_inserted += inserted_count
            rows_skipped += len(tx_values) - inserted_count

        await session.flush()

    # Update the import run record
    run = await session.get(ImportRun, run_id)
    if run:
        run.rows_total = len(rows) + len(parse_errors)
        run.rows_inserted = rows_inserted
        run.rows_skipped = rows_skipped
        run.rows_errored = rows_errored
        run.finished_at = datetime.utcnow()
        run.status = "done"

    await session.commit()

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete

from app.database import get_db
from app.models.import_run import ImportRun
from app.models.transaction import Transaction
from app.schemas.import_run import ImportRunOut, ImportRunList
from app.services.csv_parser import parse_cashew_csv
from app.services.importer import import_rows
from app.config import settings

router = APIRouter(tags=["imports"])


@router.post("/imports", response_model=list[ImportRunOut], status_code=201)
async def create_import(
    files: list[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
):
    results = []
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    for file in files:
        content = await file.read()
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File {file.filename} exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit",
            )

        run = ImportRun(filename=file.filename or "unknown.csv", status="processing")
        db.add(run)
        await db.flush()

        try:
            rows, parse_errors = parse_cashew_csv(content)
            await import_rows(db, rows, parse_errors, run.id, file.filename or "unknown.csv")
        except Exception as exc:
            run.status = "failed"
            await db.commit()
            raise HTTPException(status_code=500, detail=str(exc))

        await db.refresh(run)
        results.append(run)

    return results


@router.get("/imports", response_model=ImportRunList)
async def list_imports(
    page: int = 1,
    page_size: int = 20,
    db: AsyncSession = Depends(get_db),
):
    offset = (page - 1) * page_size
    total_result = await db.execute(select(func.count(ImportRun.id)))
    total = total_result.scalar_one()
    result = await db.execute(
        select(ImportRun).order_by(ImportRun.started_at.desc()).offset(offset).limit(page_size)
    )
    return {"items": result.scalars().all(), "total": total}


@router.get("/imports/{run_id}", response_model=ImportRunOut)
async def get_import(run_id: int, db: AsyncSession = Depends(get_db)):
    run = await db.get(ImportRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Import run not found")
    return run


@router.delete("/imports/all", status_code=200)
async def delete_all_imports(db: AsyncSession = Depends(get_db)):
    """Delete all imported transactions and import run history.
    Accounts, categories and budget plans are preserved."""
    tx_result  = await db.execute(delete(Transaction))
    run_result = await db.execute(delete(ImportRun))
    await db.commit()
    return {
        "transactions_deleted": tx_result.rowcount,
        "runs_deleted": run_result.rowcount,
    }

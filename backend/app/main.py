from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import engine, Base
import app.models  # noqa: F401 — register all models with Base


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables on startup (dev convenience; in prod use Alembic)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(
    title="Personal Finance API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from app.routers import imports, dashboard, transactions, reference, budget_plans  # noqa: E402

app.include_router(imports.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(transactions.router, prefix="/api/v1")
app.include_router(reference.router, prefix="/api/v1")
app.include_router(budget_plans.router, prefix="/api/v1")


@app.get("/health")
async def health():
    return {"status": "ok"}

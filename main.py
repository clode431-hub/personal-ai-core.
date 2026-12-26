"""PERSONAL AI CORE — единая точка входа."""
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from app.api.auth import router as auth_router
from app.api.conversations import router as conversations_router
from app.api.memory import router as memory_router
from app.api.password_reset import router as password_reset_router
from app.models.password_reset import PasswordResetCode  # noqa: F401 — регистрирует таблицу
from app.core.database import Base, engine
from app.models import entities  # noqa: F401  — регистрирует таблицы

ROOT = Path(__file__).resolve().parent
VERSION = "1.1.0"


@asynccontextmanager
async def lifespan(_app):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="PERSONAL AI CORE",
    version=VERSION,
    description="Independent personal AI platform (NumPy Transformer)",
    lifespan=lifespan,
)

app.include_router(auth_router)
app.include_router(conversations_router)
app.include_router(memory_router)
app.include_router(password_reset_router)


@app.get("/")
def home():
    return FileResponse(ROOT / "web" / "index.html")


@app.get("/reset-password")
def password_reset_page():
    return FileResponse(ROOT / "web" / "reset-password.html")


@app.get("/api/info")
def api_info():
    model = "runs/first_corpus_v1/best.npz"
    if not (ROOT / model).exists():
        model = "checkpoint_stage1.npz"
    return {
        "project": "PERSONAL AI CORE",
        "version": VERSION,
        "status": "online",
        "default_model": model,
        "time": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "personal-ai-core",
        "version": VERSION,
    }

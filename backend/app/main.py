from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models  # noqa: F401  (enregistre les tables)
from .config import settings
from .database import Base, engine
from .routers import auth, dashboard, products, sales


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(
    title="StockFlow API",
    description="Gestion de stock et de ventes pour petits commerces.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (auth.router, products.router, sales.router, dashboard.router):
    app.include_router(router)


@app.get("/health", tags=["système"])
def health():
    return {"status": "ok"}

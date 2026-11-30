"""Code City API. Every module in app/routers that exposes `router` is mounted
automatically under /api, so new features only need a new router file."""
import importlib
import pkgutil

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import config, routers

app = FastAPI(title="Code City API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

for _m in pkgutil.iter_modules(routers.__path__):
    _mod = importlib.import_module(f"{routers.__name__}.{_m.name}")
    if hasattr(_mod, "router"):
        app.include_router(_mod.router, prefix="/api")

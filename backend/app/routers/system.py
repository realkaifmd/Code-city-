from fastapi import APIRouter

from .. import config

router = APIRouter(tags=["system"])


@router.get("/health")
def health():
    return {"status": "ok", "github_token": bool(config.GITHUB_TOKEN)}

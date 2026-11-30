"""Background analysis job. Runs in a Celery worker when one is configured,
otherwise in a small local thread pool inside the API process."""
import asyncio
from concurrent.futures import ThreadPoolExecutor

from . import db
from .city import build_city
from .github import load_repo

pool = ThreadPoolExecutor(max_workers=2)


def _message(e: Exception) -> str:
    resp = getattr(e, "response", None)
    if resp is not None:
        return {404: "Repository or branch not found (private repos need a token).",
                401: "GitHub rejected the token.",
                403: "GitHub rate limit reached. Add a token and try again."}.get(resp.status_code, f"GitHub error {resp.status_code}")
    return str(e)[:300]


def run_analysis(job_id: str, url: str, branch: str | None = None, token: str | None = None) -> None:
    try:
        db.job_update(job_id, status="running", stage="Fetching repository from GitHub")
        meta, sources = asyncio.run(load_repo(url, token, branch))
        if not sources:
            raise ValueError("No supported source files found in this repository.")
        db.job_update(job_id, stage=f"Analyzing {len(sources)} files")
        city = build_city(meta, sources)
        db.job_update(job_id, stage="Saving the city")
        db.save(meta["key"], city, sources)
        db.job_update(job_id, status="done", stage="Done", key=meta["key"])
    except Exception as e:  # noqa: BLE001 - report any failure to the user
        db.job_update(job_id, status="error", stage="Failed", error=_message(e))

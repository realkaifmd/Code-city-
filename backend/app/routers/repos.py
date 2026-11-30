import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from ..services import store
from ..services.city import build_city
from ..services.github import GitHub, load_repo, parse_repo_url

router = APIRouter(prefix="/repos", tags=["repos"])


class AnalyzeRequest(BaseModel):
    url: str
    branch: str | None = None
    token: str | None = None


def _http_error(e: httpx.HTTPStatusError) -> HTTPException:
    code = e.response.status_code
    msg = {404: "Repository or branch not found (private repos need a token).",
           401: "GitHub rejected the token.",
           403: "GitHub rate limit reached. Add a token and try again."}.get(code, f"GitHub error {code}")
    return HTTPException(code if code in (401, 403, 404) else 502, msg)


@router.post("/analyze")
async def analyze(req: AnalyzeRequest):
    try:
        meta, sources = await load_repo(req.url, req.token, req.branch)
        if not sources:
            raise ValueError("No supported source files found in this repository.")
        city = await run_in_threadpool(build_city, meta, sources)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except httpx.HTTPStatusError as e:
        raise _http_error(e)
    store.put(meta["key"], city, sources)
    return city


@router.get("/source")
def source(key: str, path: str):
    item = store.get(key)
    if not item or path not in item["sources"]:
        raise HTTPException(404, "Source not cached. Analyze the repository again.")
    return {"path": path, "content": item["sources"][path]}


@router.get("/branches")
async def branches(url: str, token: str | None = None):
    owner, name, _ = parse_repo_url(url)
    gh = GitHub(token)
    try:
        return await gh.branches(owner, name)
    except httpx.HTTPStatusError as e:
        raise _http_error(e)
    finally:
        await gh.aclose()


@router.get("/commits")
async def commits(url: str, branch: str, limit: int = 100, token: str | None = None):
    owner, name, _ = parse_repo_url(url)
    gh = GitHub(token)
    try:
        return await gh.commits(owner, name, branch, limit)
    except httpx.HTTPStatusError as e:
        raise _http_error(e)
    finally:
        await gh.aclose()

"""Git history time machine: builds several commit snapshots that share ONE layout,
so buildings appear, disappear, grow and change colour in place while you scrub the timeline."""
import os
import posixpath

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from ..services.analyzer import language_of
from ..services.city import build_city
from ..services.github import GitHub, parse_repo_url, wanted
from ..services.layout import _height, layout

router = APIRouter(prefix="/history", tags=["history"])
MAX_HISTORY_FILES = int(os.getenv("MAX_HISTORY_FILES", "250"))


class FramesRequest(BaseModel):
    url: str
    branch: str
    shas: list[str]
    token: str | None = None


def assemble_frames(metas: list, cities: list):
    """Merge per-commit cities into frames with a shared file list and layout."""
    maxima: dict = {}
    for c in cities:
        for f in c["files"]:
            m = maxima.setdefault(f["path"], {"path": f["path"], "loc": 0, "complexity": 1})
            m["loc"] = max(m["loc"], f["loc"])
            m["complexity"] = max(m["complexity"], f["complexity"])
    union = [maxima[p] for p in sorted(maxima)]
    districts, size = layout(union)
    pos = {u["path"]: i for i, u in enumerate(union)}

    frames = []
    for meta, c in zip(metas, cities):
        by = {f["path"]: f for f in c["files"]}
        files = []
        for u in union:
            p, f = u["path"], by.get(u["path"])
            shape = {"x": u["x"], "z": u["z"], "w": u["w"], "d": u["d"]}
            if f:
                files.append({**f, **shape, "h": _height(f), "present": True})
            else:
                files.append({
                    "path": p, "name": posixpath.basename(p), "dir": posixpath.dirname(p),
                    "lang": language_of(p) or "", "is_test": False, "loc": 0, "complexity": 0,
                    "functions": 0, "size": 0, "fan_in": 0, "fan_out": 0, "dup_ratio": 0,
                    "flags": [], "health": 100, **shape, "h": 0.01, "present": False,
                })
        edges = [[pos[c["files"][a]["path"]], pos[c["files"][b]["path"]]] for a, b in c["edges"]]
        frames.append({"sha": meta["sha"], "meta": {**meta, "size": size}, "files": files,
                       "districts": districts, "edges": edges, "stats": c["stats"]})
    return frames


@router.post("/frames")
async def frames(req: FramesRequest):
    if not 1 <= len(req.shas) <= 20:
        raise HTTPException(400, "Provide between 1 and 20 commits.")
    try:
        owner, name, _ = parse_repo_url(req.url)
    except ValueError as e:
        raise HTTPException(400, str(e))

    gh = GitHub(req.token)
    snapshots = []
    try:
        info = await gh.repo(owner, name)
        blob_cache: dict = {}  # blob sha -> text, so unchanged files are fetched once
        for sha in req.shas:
            blobs, _ = await gh.tree(owner, name, sha)
            cand = sorted((b for b in blobs if wanted(b)), key=lambda b: -b.get("size", 0))[:MAX_HISTORY_FILES]
            need = [b for b in cand if b["sha"] not in blob_cache]
            texts = await gh.texts(owner, name, sha, [b["path"] for b in need])
            for b in need:
                if b["path"] in texts:
                    blob_cache[b["sha"]] = texts[b["path"]]
            sources = {b["path"]: blob_cache[b["sha"]] for b in cand if b["sha"] in blob_cache}
            if sources:
                snapshots.append((sha, sources))
    except httpx.HTTPStatusError as e:
        code = e.response.status_code
        raise HTTPException(code if code in (401, 403, 404) else 502, f"GitHub error {code}")
    finally:
        await gh.aclose()

    if not snapshots:
        raise HTTPException(400, "No supported source files found in the selected commits.")

    base = {"key": f"{owner}/{name}@{req.branch}", "owner": owner, "repo": name, "ref": req.branch,
            "description": info.get("description"), "stars": info.get("stargazers_count"),
            "default_branch": info["default_branch"], "url": info["html_url"],
            "tree_truncated": False, "capped": False}
    metas, cities = [], []
    for sha, sources in snapshots:
        meta = {**base, "sha": sha, "total_source_files": len(sources)}
        cities.append(await run_in_threadpool(build_city, meta, sources))
        metas.append(meta)
    return await run_in_threadpool(assemble_frames, metas, cities)

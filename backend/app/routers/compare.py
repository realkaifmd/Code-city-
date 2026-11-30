"""Repository / branch comparison. Builds one merged city (shared layout) where every file
is tagged added, removed, changed or unchanged. Requires the Phase 2 history router."""
from collections import Counter

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from ..services import store
from ..services.city import build_city
from ..services.github import load_repo
from .history import assemble_frames
from .repos import _http_error

router = APIRouter(prefix="/compare", tags=["compare"])


class CompareRequest(BaseModel):
    key: str  # cache key of the city currently shown (side A)
    url: str  # repository for side B (use the same URL + another branch to compare branches)
    branch: str | None = None
    token: str | None = None


def merge(meta_a, meta_b, city_a, city_b, src_a, src_b):
    fa, fb = assemble_frames([{**meta_a, "sha": "a"}, {**meta_b, "sha": "b"}], [city_a, city_b])
    files, counts, changes = [], Counter(), []
    for a, b in zip(fa["files"], fb["files"]):
        p = a["path"]
        if a["present"] and b["present"]:
            status = "same" if src_a.get(p) == src_b.get(p) else "changed"
        elif b["present"]:
            status = "added"
        else:
            status = "removed"
        base = b if b["present"] else a
        f = {**base, "present": True, "flags": [] if status == "same" else [f"diff_{status}"]}
        f["compare"] = {"status": status, "loc": [a["loc"], b["loc"]], "complexity": [a["complexity"], b["complexity"]]}
        files.append(f)
        counts[status] += 1
        if status != "same":
            changes.append({"path": p, "status": status, "loc": [a["loc"], b["loc"]],
                            "complexity": [a["complexity"], b["complexity"]]})
    changes.sort(key=lambda c: -(abs(c["complexity"][1] - c["complexity"][0]) + abs(c["loc"][1] - c["loc"][0]) / 50))

    ea, eb = {tuple(e) for e in fa["edges"]}, {tuple(e) for e in fb["edges"]}
    sa, sb = city_a["stats"], city_b["stats"]
    pick = lambda s: {k: s[k] for k in ("files", "loc", "avg_complexity", "health", "dependencies", "functions")}
    key = f'compare:{meta_a["key"]}|{meta_b["key"]}'
    meta = {**meta_a, "key": key, "size": fa["meta"]["size"],
            "ref": f'{meta_a["ref"]} → {meta_b["owner"]}/{meta_b["repo"]}@{meta_b["ref"]}',
            "capped": bool(meta_a.get("capped") or meta_b.get("capped")), "total_source_files": len(files)}
    city = {
        "meta": meta, "files": files, "districts": fa["districts"],
        "edges": [list(e) for e in sorted(ea | eb)],
        "stats": {**sb, "files": len(files),
                  "flags": {f"diff_{k}": v for k, v in counts.items() if k != "same" and v}},
        "compare": {"a": meta_a["key"], "b": meta_b["key"], "counts": dict(counts),
                    "edges": {"added": len(eb - ea), "removed": len(ea - eb)},
                    "summary": {"a": pick(sa), "b": pick(sb)}, "changes": changes[:500]},
    }
    return city, {**src_a, **src_b}


@router.post("")
async def compare(req: CompareRequest):
    item = store.get(req.key)
    if not item:
        raise HTTPException(404, "Current repository not cached. Build the city again.")
    try:
        meta_b, src_b = await load_repo(req.url, req.token, req.branch)
        if not src_b:
            raise ValueError("No supported source files found in the second repository.")
        city_b = await run_in_threadpool(build_city, meta_b, src_b)
        meta_a = item["city"]["meta"]
        city, sources = await run_in_threadpool(merge, meta_a, meta_b, item["city"], city_b, item["sources"], src_b)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except httpx.HTTPStatusError as e:
        raise _http_error(e)
    store.put(city["meta"]["key"], city, sources)
    return city

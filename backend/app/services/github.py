"""GitHub access: REST for metadata/tree/commits, raw.githubusercontent.com for file contents."""
import asyncio
import re
from urllib.parse import quote

import httpx

from .. import config
from .analyzer import language_of

API = "https://api.github.com"
RAW = "https://raw.githubusercontent.com"
URL_RE = re.compile(r"^(?:https?://)?(?:www\.)?(?:github\.com/)?([\w.-]+)/([\w.-]+?)(?:\.git)?(?:/tree/(.+?))?/?$")
SKIP_DIRS = {"node_modules", "vendor", "dist", "build", ".git", "__pycache__", "venv", ".venv", "target",
             ".next", "coverage", "third_party", "site-packages", "bower_components", "out", ".idea", ".vscode"}


def parse_repo_url(url: str):
    m = URL_RE.match(url.strip())
    if not m:
        raise ValueError("Enter a GitHub URL such as https://github.com/owner/repo")
    return m.group(1), m.group(2), m.group(3)


def wanted(blob: dict) -> bool:
    path = blob["path"]
    if not language_of(path) or path.endswith((".min.js", ".d.ts")):
        return False
    if any(seg in SKIP_DIRS for seg in path.split("/")[:-1]):
        return False
    return blob.get("size", 0) <= config.MAX_FILE_BYTES


class GitHub:
    def __init__(self, token: str | None = None):
        token = token or config.GITHUB_TOKEN
        headers = {"Accept": "application/vnd.github+json", "User-Agent": "code-city"}
        if token:
            headers["Authorization"] = f"token {token}"
        self.client = httpx.AsyncClient(headers=headers, timeout=30, follow_redirects=True)

    async def aclose(self):
        await self.client.aclose()

    async def _json(self, path: str, **params):
        r = await self.client.get(API + path, params=params or None)
        r.raise_for_status()
        return r.json()

    async def repo(self, owner, repo):
        return await self._json(f"/repos/{owner}/{repo}")

    async def branches(self, owner, repo):
        data = await self._json(f"/repos/{owner}/{repo}/branches", per_page=100)
        return [b["name"] for b in data]

    async def commits(self, owner, repo, ref, limit=100):
        data = await self._json(f"/repos/{owner}/{repo}/commits", sha=ref, per_page=min(limit, 100))
        return [{"sha": c["sha"], "message": c["commit"]["message"].split("\n")[0],
                 "author": (c["commit"]["author"] or {}).get("name"),
                 "date": (c["commit"]["author"] or {}).get("date")} for c in data]

    async def tree(self, owner, repo, ref):
        data = await self._json(f"/repos/{owner}/{repo}/git/trees/{quote(ref, safe='/')}", recursive=1)
        return [t for t in data["tree"] if t["type"] == "blob"], data.get("truncated", False)

    async def texts(self, owner, repo, ref, paths):
        sem = asyncio.Semaphore(16)

        async def one(p):
            async with sem:
                try:
                    r = await self.client.get(f"{RAW}/{owner}/{repo}/{quote(ref, safe='/')}/{quote(p)}")
                    return p, (r.text if r.status_code == 200 else None)
                except httpx.HTTPError:
                    return p, None

        return {p: t for p, t in await asyncio.gather(*(one(p) for p in paths)) if t}


async def load_repo(url: str, token: str | None = None, branch: str | None = None):
    owner, name, url_ref = parse_repo_url(url)
    gh = GitHub(token)
    try:
        info = await gh.repo(owner, name)
        ref = branch or url_ref or info["default_branch"]
        blobs, truncated = await gh.tree(owner, name, ref)
        cand = sorted((b for b in blobs if wanted(b)), key=lambda b: -b.get("size", 0))
        capped = len(cand) > config.MAX_FILES
        total = len(cand)
        sources = await gh.texts(owner, name, ref, [b["path"] for b in cand[: config.MAX_FILES]])
    finally:
        await gh.aclose()
    meta = {
        "key": f"{owner}/{name}@{ref}", "owner": owner, "repo": name, "ref": ref,
        "description": info.get("description"), "stars": info.get("stargazers_count"),
        "default_branch": info["default_branch"], "url": info["html_url"],
        "tree_truncated": truncated, "capped": capped, "total_source_files": total,
    }
    return meta, sources

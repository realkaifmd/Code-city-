"""AI codebase assistant (Google Gemini). Answers questions about the analysed repo and
returns the files it refers to so the frontend can highlight their buildings."""
import json
import os

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..services import store

router = APIRouter(prefix="/assistant", tags=["assistant"])
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

SYSTEM = """You are the AI assistant inside Code City, a tool that shows a GitHub repository as a 3D city
(files = buildings, folders = districts, imports = roads). You are given metrics for the repository's files
and sometimes source code. Answer the developer's question clearly and concisely in plain text (no markdown).
Only talk about files that appear in the provided listing. Respond ONLY with JSON of the form
{"answer": "<text>", "files": ["<exact file path>", ...]} where "files" lists up to 8 exact paths from the listing
that are most relevant to your answer (use [] if none)."""


class Msg(BaseModel):
    role: str
    text: str


class ChatRequest(BaseModel):
    key: str
    message: str
    history: list[Msg] = []
    selected: str | None = None


def _head(text: str, n: int = 180) -> str:
    return "\n".join(text.splitlines()[:n])


def build_context(city: dict, sources: dict, message: str, selected: str | None) -> str:
    files, edges, stats, meta = city["files"], city["edges"], city["stats"], city["meta"]
    ranked = sorted(range(len(files)),
                    key=lambda i: -(files[i]["fan_in"] + files[i]["fan_out"] + files[i]["complexity"] / 5))[:350]
    listing = "\n".join(
        f'{f["path"]} | {f["lang"]} | loc {f["loc"]} | complexity {f["complexity"]} | '
        f'imported by {f["fan_in"]} | imports {f["fan_out"]} | {",".join(f["flags"]) or "ok"}'
        for f in (files[i] for i in ranked))
    langs = ", ".join(f'{l["name"]} {l["loc"]} loc' for l in stats["languages"][:6])
    externals = ", ".join(e["name"] for e in stats["externals"][:12])
    parts = [
        f'REPOSITORY {meta["owner"]}/{meta["repo"]}@{meta["ref"]}: {meta.get("description") or "no description"}',
        f'{stats["files"]} files, {stats["loc"]} lines, {stats["dependencies"]} internal dependencies, '
        f'health {stats["health"]}/100. Languages: {langs}. External packages: {externals or "none"}. '
        f'Issue counts: {stats["flags"]}.',
        "FILES (most connected/complex first):\n" + listing,
    ]
    detail = []
    if selected in sources:
        detail.append(selected)
    low = message.lower()
    for f in files:
        if len(detail) >= 3:
            break
        if f["path"] not in detail and f["name"].lower() in low:
            detail.append(f["path"])
    pos = {f["path"]: i for i, f in enumerate(files)}
    for p in detail:
        i = pos[p]
        outs = [files[b]["path"] for a, b in edges if a == i][:15]
        ins = [files[a]["path"] for a, b in edges if b == i][:15]
        parts.append(f"FILE DETAIL {p}\nimports: {outs}\nimported by: {ins}\nsource (first lines):\n{_head(sources[p])}")
    if selected:
        parts.append(f"The developer currently has this file selected: {selected}")
    return "\n\n".join(parts)


@router.post("/chat")
async def chat(req: ChatRequest):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(400, "Add GEMINI_API_KEY=... to backend/.env and restart the backend.")
    item = store.get(req.key)
    if not item:
        raise HTTPException(404, "Repository not cached. Build the city again.")
    city, sources = item["city"], item["sources"]

    contents = [{"role": "user" if m.role == "user" else "model", "parts": [{"text": m.text}]}
                for m in req.history[-6:]]
    contents.append({"role": "user", "parts": [{
        "text": build_context(city, sources, req.message, req.selected) + "\n\nQUESTION: " + req.message}]})
    payload = {"systemInstruction": {"parts": [{"text": SYSTEM}]}, "contents": contents,
               "generationConfig": {"responseMimeType": "application/json", "temperature": 0.3}}
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    async with httpx.AsyncClient(timeout=90) as client:
        r = await client.post(GEMINI_URL.format(model=model),
                              headers={"x-goog-api-key": api_key, "Content-Type": "application/json"}, json=payload)
    if r.status_code == 429:
        raise HTTPException(429, "Gemini free quota reached. Wait a minute and try again.")
    if r.status_code in (400, 403):
        detail = r.json().get("error", {}).get("message", "") if r.headers.get("content-type", "").startswith("application/json") else ""
        raise HTTPException(400, f"Gemini rejected the request: {detail[:200]}")
    if r.status_code != 200:
        raise HTTPException(502, f"Gemini error {r.status_code}")

    try:
        text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError):
        raise HTTPException(502, "Gemini returned no answer. Try rephrasing.")
    try:
        data = json.loads(text)
        answer, files = str(data.get("answer", "")), data.get("files", [])
    except (json.JSONDecodeError, AttributeError):
        answer, files = text, []
    known = {f["path"] for f in city["files"]}
    files = [p for p in files if isinstance(p, str) and p in known][:8]
    return {"answer": answer, "files": files}

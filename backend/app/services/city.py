"""Turns raw repository sources into the city model consumed by the frontend."""
import posixpath
from collections import Counter

from .analyzer import analyze_file, language_of
from .graph import build_graph
from .health import apply_health, is_test
from .layout import layout


def build_city(meta: dict, sources: dict) -> dict:
    files = []
    for path, text in sources.items():
        lang = language_of(path)
        if not lang:
            continue
        files.append({
            "path": path, "name": posixpath.basename(path), "dir": posixpath.dirname(path),
            "lang": lang, "is_test": is_test(path), **analyze_file(path, text, lang),
        })
    files.sort(key=lambda f: f["path"])
    edges, externals = build_graph(files)
    apply_health(files, edges, sources)
    districts, size = layout(files)

    langs: dict = {}
    for f in files:
        l = langs.setdefault(f["lang"], {"name": f["lang"], "loc": 0, "files": 0})
        l["loc"] += f["loc"]
        l["files"] += 1
    flag_counts = Counter(fl for f in files for fl in f["flags"])
    src = [f for f in files if not f["is_test"]]
    stats = {
        "files": len(files),
        "directories": len(districts),
        "loc": sum(f["loc"] for f in files),
        "functions": sum(f["functions"] for f in files),
        "dependencies": len(edges),
        "avg_complexity": round(sum(f["complexity"] for f in files) / max(1, len(files)), 1),
        "test_files": len(files) - len(src),
        "languages": sorted(langs.values(), key=lambda l: -l["loc"]),
        "flags": dict(flag_counts),
        "top_complex": [f["path"] for f in sorted(files, key=lambda f: -f["complexity"])[:10]],
        "most_connected": [f["path"] for f in sorted(files, key=lambda f: -(f["fan_in"] + f["fan_out"]))[:10]],
        "externals": [{"name": k, "count": v} for k, v in externals.most_common(20)],
        "health": round(sum(f["health"] for f in files) / max(1, len(files))),
    }
    slim = [{k: v for k, v in f.items() if k != "imports"} for f in files]
    return {"meta": {**meta, "size": size}, "files": slim, "districts": districts,
            "edges": [list(e) for e in edges], "stats": stats}

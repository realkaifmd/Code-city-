"""Code-health heuristics: complexity, size, coupling, duplication, missing tests, unused files."""
import hashlib
import posixpath
import re
from collections import defaultdict

TEST_RE = re.compile(
    r"(^|/)(tests?|__tests__|specs?)(/|$)|(^|/)test_[^/]*$|[._]test\.[^/]+$|[._]spec\.[^/]+$|_test\.[^/]+$"
)
ENTRY = {"main", "index", "app", "cli", "__main__", "__init__", "setup", "manage", "wsgi", "asgi",
         "conftest", "config", "settings", "server", "mod", "lib"}
_NORM = re.compile(r"\s+")


def is_test(path: str) -> bool:
    return bool(TEST_RE.search(path))


def _stem(path: str) -> str:
    s = posixpath.splitext(posixpath.basename(path))[0].lower()
    s = re.sub(r"^test_|_test$|\.test$|\.spec$|_spec$", "", s)
    return s


def duplication(sources: dict, window: int = 4) -> dict:
    seen = defaultdict(set)
    per_file = {}
    for path, text in sources.items():
        lines = [_NORM.sub(" ", l.strip()) for l in text.splitlines()]
        lines = [l for l in lines if len(l) >= 15 and not l.startswith(("//", "#", "*", "/*", "import ", "from "))]
        hashes = [hashlib.md5("\n".join(lines[i:i + window]).encode()).hexdigest()[:12]
                  for i in range(max(0, len(lines) - window + 1))]
        per_file[path] = hashes
        for h in set(hashes):
            seen[h].add(path)
    out = {}
    for path, hashes in per_file.items():
        out[path] = (sum(1 for h in hashes if len(seen[h]) > 1) / len(hashes)) if len(hashes) >= 8 else 0.0
    return out


def apply_health(files, edges, sources):
    inn, out = defaultdict(set), defaultdict(set)
    for s, t in edges:
        out[s].add(t)
        inn[t].add(s)
    tested = set()
    for s, t in edges:
        if files[s]["is_test"] and not files[t]["is_test"]:
            tested.add(t)
    test_stems = {_stem(f["path"]) for f in files if f["is_test"]}
    dup = duplication(sources)

    for i, f in enumerate(files):
        f["fan_in"], f["fan_out"] = len(inn[i]), len(out[i])
        f["dup_ratio"] = round(dup.get(f["path"], 0.0), 2)
        flags = []
        loc, cx = f["loc"], f["complexity"]
        if cx >= 40 or (cx >= 20 and loc and cx / loc > 0.25):
            flags.append("high_complexity")
        if f["fan_in"] + f["fan_out"] >= 15:
            flags.append("coupled")
        if f["dup_ratio"] >= 0.25:
            flags.append("duplicated")
        if loc >= 600:
            flags.append("large_file")
        if not f["is_test"]:
            if loc >= 40 and i not in tested and _stem(f["path"]) not in test_stems:
                flags.append("untested")
            name = posixpath.splitext(posixpath.basename(f["path"]))[0].lower()
            if f["fan_in"] == 0 and name not in ENTRY:
                flags.append("unused")
        f["flags"] = flags
        penalty = {"high_complexity": 25, "coupled": 15, "duplicated": 15, "large_file": 15,
                   "untested": 8, "unused": 5}
        f["health"] = max(0, 100 - sum(penalty[x] for x in flags))

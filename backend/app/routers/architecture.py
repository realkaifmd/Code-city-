"""Architecture overview: groups files into modules, finds module dependencies,
layers, circular dependencies, external packages and likely bottlenecks."""
import math
from collections import Counter, defaultdict

from fastapi import APIRouter, HTTPException

from ..services import store
from ..services.analyzer import analyze_file
from ..services.graph import Resolver, _external

router = APIRouter(prefix="/architecture", tags=["architecture"])
MAX_MODULES = 24


def _group(files):
    """Top-level folders as modules; large modules are split into sub-modules."""
    groups, depth = {}, {}
    for i, f in enumerate(files):
        parts = f["path"].split("/")
        key = parts[0] if len(parts) > 1 else "(root)"
        groups.setdefault(key, []).append(i)
        depth[key] = 1
    total = len(files)
    while len(groups) < MAX_MODULES:
        cand = [(len(v), k) for k, v in groups.items()
                if k != "(root)" and len(v) / total > 0.3
                and any(len(files[i]["path"].split("/")) > depth[k] + 1 for i in v)]
        if not cand:
            break
        _, k = max(cand)
        members, d = groups.pop(k), depth.pop(k)
        for i in members:
            parts = files[i]["path"].split("/")
            nk = "/".join(parts[: d + 1]) if len(parts) > d + 1 else k
            groups.setdefault(nk, []).append(i)
            depth.setdefault(nk, d + 1 if nk != k else d)
    return groups


def _scc(n, adj):
    idx, low, on, comp = [-1] * n, [0] * n, [False] * n, [-1] * n
    stack, counter, c = [], [0], [0]

    def visit(v):
        idx[v] = low[v] = counter[0]
        counter[0] += 1
        stack.append(v)
        on[v] = True
        for w in adj[v]:
            if idx[w] == -1:
                visit(w)
                low[v] = min(low[v], low[w])
            elif on[w]:
                low[v] = min(low[v], idx[w])
        if low[v] == idx[v]:
            while True:
                w = stack.pop()
                on[w] = False
                comp[w] = c[0]
                if w == v:
                    break
            c[0] += 1

    for v in range(n):
        if idx[v] == -1:
            visit(v)
    return comp, c[0]


def _layers(comp, ncomp, weights):
    preds = defaultdict(set)
    for a, b in weights:
        if comp[a] != comp[b]:
            preds[comp[b]].add(comp[a])
    memo = {}

    def lay(c):
        if c not in memo:
            memo[c] = 0 if not preds[c] else 1 + max(lay(p) for p in preds[c])
        return memo[c]

    return [lay(comp[i]) for i in range(len(comp))]


@router.get("")
def architecture(key: str):
    item = store.get(key)
    if not item:
        raise HTTPException(404, "Repository not cached. Build the city again.")
    city, sources = item["city"], item["sources"]
    files, edges, stats = city["files"], city["edges"], city["stats"]

    groups = _group(files)
    keys = sorted(groups)
    kidx = {k: i for i, k in enumerate(keys)}
    owner = [0] * len(files)
    for k, members in groups.items():
        for i in members:
            owner[i] = kidx[k]
    n = len(keys)

    weight = Counter()
    for a, b in edges:
        if owner[a] != owner[b]:
            weight[(owner[a], owner[b])] += 1
    adj = [[] for _ in range(n)]
    for a, b in weight:
        adj[a].append(b)
    comp, ncomp = _scc(n, adj)
    comp_size = Counter(comp)
    layer = _layers(comp, ncomp, weight)

    resolver = Resolver([f["path"] for f in files])
    ext_by_module = [Counter() for _ in range(n)]
    ext_users = defaultdict(set)
    for i, f in enumerate(files):
        imps = analyze_file(f["path"], sources[f["path"]], f["lang"])["imports"]
        seen = set()
        for spec in imps:
            if resolver.resolve(f["path"], spec, f["lang"]):
                continue
            top = _external(spec, f["lang"])
            if top and resolver.resolve(f["path"], top, f["lang"]) is None:
                seen.add(top)
        for top in seen:
            ext_by_module[owner[i]][top] += 1
            ext_users[top].add(keys[owner[i]])

    total_files, total_loc = len(files), max(1, stats["loc"])
    gavg = max(1.0, stats["avg_complexity"])
    hub_min = max(3, math.ceil(0.3 * n))
    modules = []
    for k in keys:
        i = kidx[k]
        members = [files[j] for j in groups[k]]
        loc = sum(f["loc"] for f in members)
        avg_cx = round(sum(f["complexity"] for f in members) / len(members), 1)
        health = round(sum(f["health"] for f in members) / len(members))
        flags = Counter(fl for f in members for fl in f["flags"])
        deps = sorted(keys[b] for (a, b) in weight if a == i)
        used = sorted(keys[a] for (a, b) in weight if b == i)
        reasons = []
        if len(used) >= hub_min:
            reasons.append("hub")
        if comp_size[comp[i]] > 1:
            reasons.append("cycle")
        if avg_cx > 1.5 * gavg and loc >= 300:
            reasons.append("complex")
        if health < 70:
            reasons.append("unhealthy")
        if loc / total_loc > 0.35 and n > 3:
            reasons.append("oversized")
        modules.append({
            "id": k, "name": k, "files": len(members), "loc": loc, "avg_complexity": avg_cx,
            "health": health, "flags": dict(flags), "tests": sum(1 for f in members if f["is_test"]),
            "depends_on": deps, "used_by": used,
            "instability": round(len(deps) / (len(deps) + len(used)), 2) if deps or used else 0,
            "layer": layer[i], "cycle": comp_size[comp[i]] > 1,
            "externals": [{"name": e, "count": c} for e, c in ext_by_module[i].most_common(8)],
            "reasons": reasons,
            "bottleneck": "hub" in reasons and any(r in reasons for r in ("cycle", "complex", "unhealthy")),
        })

    module_edges = [{"source": keys[a], "target": keys[b], "weight": w, "cycle": comp[a] == comp[b]}
                    for (a, b), w in sorted(weight.items())]
    externals = [{"name": e, "count": sum(c[e] for c in ext_by_module), "modules": sorted(m)}
                 for e, m in ext_users.items()]
    externals.sort(key=lambda e: -e["count"])
    return {
        "modules": modules, "edges": module_edges, "externals": externals[:25],
        "summary": {"modules": n, "cycles": sum(1 for c, s in comp_size.items() if s > 1),
                    "bottlenecks": [m["id"] for m in modules if m["bottleneck"]]},
    }

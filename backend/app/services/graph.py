"""Dependency graph: resolves import specifiers to files inside the repository."""
import posixpath
import re
import sys
from collections import Counter

from .analyzer import JS_LIKE

_EXTS = ["", ".py", "/__init__.py", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".vue", ".svelte",
         "/index.js", "/index.jsx", "/index.ts", "/index.tsx"]
_STDLIB = getattr(sys, "stdlib_module_names", set())
_NODE_BUILTINS = {"fs", "path", "os", "http", "https", "crypto", "util", "events", "stream", "url",
                  "child_process", "assert", "buffer", "zlib", "net", "tls", "readline", "process"}


def _strip_ext(p: str) -> str:
    return posixpath.splitext(p)[0]


class Resolver:
    def __init__(self, paths):
        self.paths = set(paths)
        self.index: dict = {}
        for p in paths:
            base = _strip_ext(p)
            keys = [base]
            if posixpath.basename(base) in ("__init__", "index"):
                keys.append(posixpath.dirname(base))
            for k in keys:
                if not k:
                    continue
                parts = k.split("/")
                for i in range(len(parts)):
                    s = "/".join(parts[i:])
                    cur = self.index.get(s, p)
                    self.index[s] = p if cur == p else None  # None = ambiguous

    def _exact(self, cand: str):
        for e in _EXTS:
            if cand + e in self.paths:
                return cand + e
        return None

    def resolve(self, src: str, spec: str, lang: str):
        d = posixpath.dirname(src)
        if lang == "Python" and spec.startswith("."):
            level = len(spec) - len(spec.lstrip("."))
            rest = spec[level:].replace(".", "/")
            base = d
            for _ in range(level - 1):
                base = posixpath.dirname(base)
            cand = posixpath.normpath(posixpath.join(base, rest)) if rest else base
            return self._exact(cand)
        if spec.startswith(("./", "../")) or spec in (".", ".."):
            return self._exact(posixpath.normpath(posixpath.join(d, spec)))
        if spec.startswith(("@/", "~/")):
            for root in ("src", "app", ""):
                hit = self._exact(posixpath.normpath(posixpath.join(root, spec[2:])))
                if hit:
                    return hit
            return None
        if lang in JS_LIKE:
            if "/" in spec and not spec.startswith("@"):
                return self.index.get(_strip_ext(spec))
            return None
        if re.search(r"\.(h|hpp|c|rb|php)$", spec):
            key = _strip_ext(spec)
        elif "." in spec or "::" in spec:
            key = spec.replace("::", "/").replace(".", "/")
        else:
            key = spec
        parts = key.split("/")
        for n in range(len(parts), 0, -1):
            hit = self.index.get("/".join(parts[:n]))
            if hit:
                return hit
        return None


def _external(spec: str, lang: str):
    if spec.startswith((".", "@/", "~/")):
        return None
    if lang in JS_LIKE:
        if spec.startswith("node:"):
            return None
        parts = spec.split("/")
        name = "/".join(parts[:2]) if spec.startswith("@") else parts[0]
        return None if name in _NODE_BUILTINS else name
    top = re.split(r"[./:]", spec)[0]
    if not top or top in _STDLIB:
        return None
    return top


def build_graph(files):
    """files: list of dicts with path, lang, imports. Returns (edges as index pairs, externals Counter)."""
    resolver = Resolver([f["path"] for f in files])
    pos = {f["path"]: i for i, f in enumerate(files)}
    edges, ext = set(), Counter()
    for i, f in enumerate(files):
        file_ext = set()
        for spec in f["imports"]:
            target = resolver.resolve(f["path"], spec, f["lang"])
            if target:
                if target != f["path"]:
                    edges.add((i, pos[target]))
                continue
            top = _external(spec, f["lang"])
            if top and resolver.resolve(f["path"], top, f["lang"]) is None:
                file_ext.add(top)
        ext.update(file_ext)
    return sorted(edges), ext

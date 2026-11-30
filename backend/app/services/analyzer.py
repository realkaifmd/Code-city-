"""Per-file static analysis: LOC, cyclomatic-style complexity, function count, imports."""
import ast
import re
from pathlib import PurePosixPath

LANGS = {
    ".py": "Python", ".js": "JavaScript", ".jsx": "JavaScript", ".mjs": "JavaScript", ".cjs": "JavaScript",
    ".ts": "TypeScript", ".tsx": "TypeScript", ".vue": "Vue", ".svelte": "Svelte",
    ".java": "Java", ".kt": "Kotlin", ".go": "Go", ".rs": "Rust", ".rb": "Ruby", ".php": "PHP",
    ".c": "C", ".h": "C", ".cc": "C++", ".cpp": "C++", ".hpp": "C++", ".cs": "C#", ".swift": "Swift",
}
JS_LIKE = {"JavaScript", "TypeScript", "Vue", "Svelte"}

_JS_IMPORT = re.compile(
    r"""(?:import\s+(?:[^'"]*?\s+from\s+)?|export\s+[^'"]*?\s+from\s+|require\(\s*|import\(\s*)['"]([^'"]+)['"]"""
)
_GENERIC_IMPORTS = [
    re.compile(r'^\s*#\s*include\s+"([^"]+)"', re.M),
    re.compile(r"^\s*import\s+(?:static\s+)?([\w.]+)\s*;", re.M),
    re.compile(r"""^\s*(?:require_relative|require|load)\s*\(?\s*['"]([^'"]+)['"]""", re.M),
    re.compile(r"^\s*use\s+([\w:]+)", re.M),
    re.compile(r"^\s*mod\s+(\w+)\s*;", re.M),
    re.compile(r'^\s*import\s+"([^"]+)"', re.M),
]
_GO_BLOCK = re.compile(r"import\s*\((.*?)\)", re.S)
_BRANCH = re.compile(r"\b(?:if|elif|for|foreach|while|case|catch|except|when|match)\b|&&|\|\||\?\?")
_FUNC_JS = re.compile(r"\bfunction\b|=>")
_FUNC_GENERIC = re.compile(r"\b(?:def|func|fn|fun|function)\b")


def language_of(path: str):
    return LANGS.get(PurePosixPath(path).suffix.lower())


def _loc(text: str, lang: str) -> int:
    hash_comment = lang in ("Python", "Ruby")
    n = 0
    for line in text.splitlines():
        s = line.strip()
        if not s:
            continue
        if hash_comment and s.startswith("#"):
            continue
        if not hash_comment and s.startswith(("//", "/*", "*", "*/")):
            continue
        n += 1
    return n


def _python(text: str):
    tree = ast.parse(text)
    cx, fn, imps = 1, 0, []
    for n in ast.walk(tree):
        if isinstance(n, (ast.If, ast.For, ast.AsyncFor, ast.While, ast.IfExp, ast.ExceptHandler,
                          ast.comprehension, ast.Assert)):
            cx += 1
        elif isinstance(n, ast.BoolOp):
            cx += len(n.values) - 1
        elif isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
            fn += 1
        elif isinstance(n, ast.Import):
            imps += [a.name for a in n.names]
        elif isinstance(n, ast.ImportFrom):
            dots = "." * n.level
            if n.module:
                imps.append(dots + n.module)
            for a in n.names:
                imps.append(f"{dots}{n.module}.{a.name}" if n.module else f"{dots}{a.name}")
    return cx, fn, imps


def _generic(text: str, lang: str):
    cx = 1 + len(_BRANCH.findall(text))
    if lang in JS_LIKE:
        fn = len(_FUNC_JS.findall(text))
        imps = _JS_IMPORT.findall(text)
    else:
        fn = len(_FUNC_GENERIC.findall(text))
        imps = []
        for rx in _GENERIC_IMPORTS:
            imps += rx.findall(text)
        for block in _GO_BLOCK.findall(text):
            imps += re.findall(r'"([^"]+)"', block)
    return cx, fn, imps


def analyze_file(path: str, text: str, lang: str) -> dict:
    cx = fn = 0
    imps: list = []
    done = False
    if lang == "Python":
        try:
            cx, fn, imps = _python(text)
            done = True
        except (SyntaxError, ValueError, RecursionError):
            pass
    if not done:
        cx, fn, imps = _generic(text, lang)
    return {
        "loc": _loc(text, lang),
        "complexity": cx,
        "functions": fn,
        "imports": list(dict.fromkeys(imps)),
        "size": len(text),
    }

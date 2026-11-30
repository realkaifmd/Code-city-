"""Squarified treemap layout: directories become districts, files become buildings."""
import math

AREA_K = 0.45
PAD = 1.0


def _squarify(items, x, y, w, h):
    def worst(areas, side):
        s, mx, mn = sum(areas), max(areas), min(areas)
        return max(side * side * mx / (s * s), (s * s) / (side * side * mn))

    out, i, n = [], 0, len(items)
    while i < n:
        side = min(w, h)
        row = [items[i]]
        i += 1
        while i < n and worst([a for _, a in row + [items[i]]], side) <= worst([a for _, a in row], side):
            row.append(items[i])
            i += 1
        s = sum(a for _, a in row)
        if w >= h:
            rw = s / h
            cy = y
            for node, a in row:
                ch = a / rw
                out.append((node, x, cy, rw, ch))
                cy += ch
            x += rw
            w -= rw
        else:
            rh = s / w
            cx = x
            for node, a in row:
                cw = a / rh
                out.append((node, cx, y, cw, rh))
                cx += cw
            y += rh
            h -= rh
    return out


def _tree(files):
    root = {"name": "", "path": "", "children": {}, "file": None}
    for f in files:
        node, parts = root, f["path"].split("/")
        for i, p in enumerate(parts[:-1]):
            node = node["children"].setdefault(
                p, {"name": p, "path": "/".join(parts[: i + 1]), "children": {}, "file": None})
        node["children"][parts[-1]] = {"name": parts[-1], "path": f["path"], "children": {}, "file": f}
    return root


def _weight(n):
    n["w"] = (n["file"]["loc"] + 30) if n["file"] else sum(_weight(c) for c in n["children"].values())
    return n["w"]


def _height(f):
    return round(2 + min(f["complexity"], 200) ** 0.8 * 0.7 + min(f["loc"], 3000) ** 0.5 * 0.12, 2)


def layout(files):
    """Mutates files with x, z, w, d, h. Returns (districts, world_size)."""
    root = _tree(files)
    total = _weight(root)
    side = math.sqrt(total * AREA_K)
    districts = []

    def place(node, x, y, w, h, depth):
        f = node["file"]
        if f:
            f["w"] = round(max(1.2, min(w * 0.8, 16)), 2)
            f["d"] = round(max(1.2, min(h * 0.8, 16)), 2)
            f["x"] = round(x + w / 2, 2)
            f["z"] = round(y + h / 2, 2)
            f["h"] = _height(f)
            return
        districts.append({"path": node["path"], "name": node["name"] or "root", "depth": depth,
                          "x": round(x + w / 2, 2), "z": round(y + h / 2, 2),
                          "w": round(w, 2), "d": round(h, 2), "files": len(_leaves(node))})
        pad = min(PAD, w * 0.08, h * 0.08)
        ix, iy, iw, ih = x + pad, y + pad, w - 2 * pad, h - 2 * pad
        kids = sorted(node["children"].values(), key=lambda k: -k["w"])
        scale = iw * ih / sum(k["w"] for k in kids)
        for k, cx, cy, cw, ch in _squarify([(k, k["w"] * scale) for k in kids], ix, iy, iw, ih):
            place(k, cx, cy, cw, ch, depth + 1)

    def _leaves(node):
        if node["file"]:
            return [node]
        return [l for c in node["children"].values() for l in _leaves(c)]

    place(root, -side / 2, -side / 2, side, side, 0)
    return districts, round(side, 1)

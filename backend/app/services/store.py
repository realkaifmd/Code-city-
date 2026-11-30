"""Small in-memory LRU cache for analysed repositories (city + raw sources)."""
from collections import OrderedDict

_MAX = 8
_CACHE: "OrderedDict[str, dict]" = OrderedDict()


def put(key: str, city: dict, sources: dict) -> None:
    _CACHE[key] = {"city": city, "sources": sources}
    _CACHE.move_to_end(key)
    while len(_CACHE) > _MAX:
        _CACHE.popitem(last=False)


def get(key: str):
    item = _CACHE.get(key)
    if item:
        _CACHE.move_to_end(key)
    return item

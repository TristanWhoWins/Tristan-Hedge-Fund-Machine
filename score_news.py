"""Score headlines written by fetch.py. Scores are cached by headline hash, so only new ones cost time."""
import glob, hashlib, json, os, sys
from finbert import FinBert, SHA256, sha256

WEIGHTS, CACHE = "model/pytorch_model.bin", "memory/sentiment_cache.json"
if sha256(WEIGHTS) != SHA256: sys.exit("Bobot FinBERT tidak sama dengan yang sudah diuji")
files = {p: json.load(open(p)) for p in glob.glob("data/*.json") if not os.path.basename(p).startswith(("daily_", "long_", "report", "papers"))}
key = lambda t: hashlib.sha1(t.encode()).hexdigest()[:16]
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
new = sorted({n["t"] for d in files.values() for n in d.get("news", []) if key(n["t"]) not in cache})
if new:
    for t, s in zip(new, FinBert().score(new)): cache[key(t)] = round(s, 3)
used = {}
for p, d in files.items():
    if not d.get("news"): continue
    for n in d["news"]: n["s"] = used[key(n["t"])] = cache[key(n["t"])]
    d["model"] = "FinBERT"; json.dump(d, open(p, "w"))
os.makedirs("memory", exist_ok=True); json.dump(used, open(CACHE, "w"))
print(f"FinBERT: {len(new)} judul baru, {len(used) - len(new)} dari cache")

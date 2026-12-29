"""Fail loudly. `python3 validate.py data` after fetch, `python3 validate.py reports` after the research steps."""
import json, sys, time
CORE = ["PLTR", "SPCX", "LMT", "NVDA", "BTC-USD"]
SHORT_OK = {"SPCX"}  # listed June 2026: may report "not enough history"

def check_data():
    for s in CORE:
        for name, need in ((s, 100 if s in SHORT_OK else 600), (f"daily_{s}", 60 if s in SHORT_OK else 700)):
            bars = json.load(open(f"data/{name}.json"))["bars"]
            t = [b[0] for b in bars]
            assert len(bars) >= need, f"{name}: hanya {len(bars)} candle"
            assert t == sorted(set(t)), f"{name}: waktu duplikat atau tidak urut"
            assert all(b[3] > 0 and b[2] >= b[3] for b in bars), f"{name}: harga tidak valid"
            assert time.time() - t[-1] < 6 * 86400, f"{name}: data basi"
            gaps = sum(b - a > 5 * 86400 for a, b in zip(t, t[1:]))
            if gaps: print(f"::warning::{name}: {gaps} celah lebih dari 5 hari")

def check_sentiment():
    for s in CORE:
        d = json.load(open(f"data/{s}.json"))
        assert not d["news"] or d.get("model") == "FinBERT", f"{s}: berita belum dinilai FinBERT"

def check_reports():
    for path, keys in (("data/report.json", CORE), ("data/papers.json", CORE),
                       ("research/ml_report.json", ["PLTR", "SPCX", "LMT", "NVDA", "BTC"])):
        r = json.load(open(path))
        for s in keys:
            assert s in r, f"{path}: {s} tidak ada"
            if "error" in r[s]:
                assert s in SHORT_OK, f"{path}: {s} gagal: {r[s]['error']}"
                print(f"::warning::{path}: {s}: {r[s]['error']}")

{"sentiment": check_sentiment, "data": check_data, "reports": check_reports}[sys.argv[1]]()
print("valid:", sys.argv[1])

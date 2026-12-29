"""Frequent headline refresh. Writes live_news.json; scores are reused for headlines already seen."""
import json, sys, time, urllib.parse as p, urllib.request as u, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from finbert import FinBert, SHA256, sha256
if sha256("model/pytorch_model.bin") != SHA256: sys.exit("bobot tidak cocok")
U = json.load(open("universe.json"))
NAMES = {"PLTR": "Palantir", "SPCX": "SpaceX", "LMT": "Lockheed Martin", "NVDA": "Nvidia", "BTC-USD": "Bitcoin"}
syms = sorted({*U, *(x for g in U.values() for v in g.values() for x in v.split())})
try: old = {n["t"]: n["s"] for v in json.load(open("previous.json"))["news"].values() for n in v}
except Exception: old = {}
out = {}
for s in syms:
    q = NAMES.get(s, s.replace("32196", "").replace("-USD", " crypto")) + " stock when:2d"
    try:
        x = u.urlopen(u.Request("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=" + p.quote(q), headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read()
        items = [{"t": i.findtext("title"), "u": i.findtext("link"), "at": int(parsedate_to_datetime(i.findtext("pubDate")).timestamp())} for i in ET.fromstring(x).iter("item")]
        seen = {}
        for n in sorted(items, key=lambda n: -n["at"]): seen.setdefault(n["t"].rsplit(" - ", 1)[0].lower(), n)
        out[s] = list(seen.values())[:15]
    except Exception as e: print("berita", s, e)
if not out: sys.exit("tidak ada berita yang berhasil diambil")
new = sorted({n["t"] for v in out.values() for n in v if n["t"] not in old})
if new: old.update(zip(new, (round(x, 3) for x in FinBert().score(new))))
for v in out.values():
    for n in v: n["s"] = old[n["t"]]
json.dump({"updated": int(time.time()), "news": out}, open("live_news.json", "w"))
print(len(out), "aset,", len(new), "judul baru")

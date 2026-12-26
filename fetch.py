import json, re, time, urllib.request as u, urllib.parse as p
import xml.etree.ElementTree as ET
U = json.load(open("universe.json"))
SYMS = sorted({*U, "IDR=X", *(x for g in U.values() for v in g.values() for x in v.split())})
POS = set("beat beats surge soar gain rally upgrade record wins contract growth strong approval".split())
NEG = set("miss falls drop plunge cut downgrade lawsuit probe weak delay loss crash ban risk".split())
def get(url):
    return urllib_open(u.Request(url, headers={"User-Agent":"Mozilla/5.0"}))
def urllib_open(r):
    return u.urlopen(r, timeout=30).read()
for s in SYMS:
    try:
        r = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{p.quote(s)}?range=1y&interval=1h"))["chart"]["result"][0]
        q = r["indicators"]["quote"][0]
        bars = [[t,o,h,l,c,v or 0] for t,o,h,l,c,v in zip(r["timestamp"],q["open"],q["high"],q["low"],q["close"],q["volume"]) if None not in (o,h,l,c)]
        news = []
        m = r["meta"]
        if s != "IDR=X":
            x = ET.fromstring(get("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q="+p.quote((m.get("shortName") or s)+" stock when:2d")))
            for i in list(x.iter("item"))[:30]:
                title = i.findtext("title"); w = set(re.findall("[a-z]+", title.lower()))
                news.append({"t":title,"u":i.findtext("link"),"s":len(w&POS)-len(w&NEG)})
        json.dump({"updated":int(time.time()),"cur":m.get("currency","USD"),"name":m.get("shortName",s),"bars":bars,"news":news}, open(f"data/{s}.json","w"))
    except Exception as e:
        print(s, e)
import glob
if not glob.glob("data/*.json"): raise SystemExit("Tidak ada data yang berhasil diambil")

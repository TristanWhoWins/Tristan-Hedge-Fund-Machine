import json, re, time, urllib.request as u, urllib.parse as p
import xml.etree.ElementTree as ET
SYMS = "PLTR SPCX LMT NVDA BTC-USD SNOW AI RKLB ASTS RTX NOC AMD INTC ETH-USD GC=F IDR=X".split()
NAMES = {"PLTR":"Palantir","SPCX":"SpaceX","LMT":"Lockheed Martin","NVDA":"Nvidia","BTC-USD":"Bitcoin"}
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
        if s in NAMES:
            x = ET.fromstring(get("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q="+p.quote(NAMES[s]+" when:2d")))
            for i in list(x.iter("item"))[:30]:
                title = i.findtext("title"); w = set(re.findall("[a-z]+", title.lower()))
                news.append({"t":title,"u":i.findtext("link"),"s":len(w&POS)-len(w&NEG)})
        json.dump({"updated":int(time.time()),"bars":bars,"news":news}, open(f"data/{s}.json","w"))
    except Exception as e:
        print(s, e)

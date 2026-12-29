import json, re, time, urllib.request as u, urllib.parse as p
p_ = p
import xml.etree.ElementTree as ET
import os
os.makedirs("data", exist_ok=True)
os.makedirs("icons", exist_ok=True)
U = json.load(open("universe.json"))
SYMS = sorted({*U, "IDR=X", *(x for g in U.values() for v in g.values() for x in v.split())})
def get(url):
    return urllib_open(u.Request(url, headers={"User-Agent":"Mozilla/5.0"}))
def urllib_open(r):
    for i in range(3):
        try:
            return u.urlopen(r, timeout=30).read()
        except Exception:
            if i == 2:
                raise
            time.sleep(2 ** i)
for s in SYMS:
    try:
        r = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{p.quote(s)}?range=2y&interval=1h"))["chart"]["result"][0]
        q = r["indicators"]["quote"][0]
        bars = [[t,o,h,l,c,v or 0] for t,o,h,l,c,v in zip(r["timestamp"],q["open"],q["high"],q["low"],q["close"],q["volume"]) if None not in (o,h,l,c)]
        news = []
        m = r["meta"]
        if s != "IDR=X":
            x = ET.fromstring(get("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q="+p.quote((m.get("shortName") or s)+" stock when:2d")))
            seen = set()
            for i in list(x.iter("item"))[:30]:
                title = i.findtext("title")
                key = title.rsplit(" - ", 1)[0].lower()
                if key in seen: continue
                seen.add(key); news.append({"t":title,"u":i.findtext("link"),"s":0})
        json.dump({"updated":int(time.time()),"cur":m.get("currency","USD"),"session":m.get("currentTradingPeriod",{}).get("regular"),"name":m.get("shortName",s),"bars":bars,"news":news}, open(f"data/{s}.json","w"))
    except Exception as e:
        print(s, e)
import glob
if not glob.glob("data/*.json"): raise SystemExit("Tidak ada data yang berhasil diambil")

import os
for s,d in (x.split(":") for x in "SNOW:snowflake.com AI:c3.ai BBAI:bigbear.ai IBM:ibm.com ORCL:oracle.com MSFT:microsoft.com GOOGL:google.com AMZN:amazon.com NOW:servicenow.com LDOS:leidos.com BAH:boozallen.com CACI:caci.com SAIC:saic.com RKLB:rocketlabusa.com FLY:fireflyspace.com NOC:northropgrumman.com BA:boeing.com ASTS:ast-science.com IRDM:iridium.com VSAT:viasat.com SATS:echostar.com TSAT:telesat.com ETL.PA:eutelsat.com SESG.PA:ses.com GSAT:globalstar.com PL:planet.com BKSY:blacksky.com RTX:rtx.com GD:gd.com LHX:l3harris.com HII:hii.com TXT:textron.com BA.L:baesystems.com RHM.DE:rheinmetall.com SAAB-B.ST:saab.com LDO.MI:leonardo.com HO.PA:thalesgroup.com ESLT:elbitsystems.com AMD:amd.com INTC:intel.com AVGO:broadcom.com MRVL:marvell.com QCOM:qualcomm.com ARM:arm.com META:meta.com ANET:arista.com CRDO:credosemi.com ALAB:asteralabs.com TSM:tsmc.com MU:micron.com ASML:asml.com ETH-USD:ethereum.org SOL-USD:solana.com BNB-USD:bnbchain.org XRP-USD:ripple.com ADA-USD:cardano.org AVAX-USD:avax.network TRX-USD:tron.network HYPE32196-USD:hyperliquid.xyz DOGE-USD:dogecoin.com LTC-USD:litecoin.org BCH-USD:bitcoincash.org XMR-USD:getmonero.org ZEC-USD:z.cash LINK-USD:chain.link MSTR:strategy.com COIN:coinbase.com MARA:mara.com RIOT:riotplatforms.com GLXY:galaxy.com QQQ:invesco.com SPY:ssga.com".split()):
    try: open(f"icons/{s}.png","wb").write(get(f"https://www.google.com/s2/favicons?domain={d}&sz=128"))
    except Exception as e: print("ikon",s,e)


for s in U:  # long daily history for the research models
    try:
        r = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{p_.quote(s)}?range=10y&interval=1d"))["chart"]["result"][0]
        q = r["indicators"].get("adjclose", [{}])[0].get("adjclose") or r["indicators"]["quote"][0]["close"]
        json.dump({"bars": [[t,c,c,c,c,0] for t,c in zip(r["timestamp"], q) if c]}, open(f"data/daily_{s}.json","w"))
    except Exception as e:
        print("harian", s, e)

for s in SYMS:  # long daily closes for the cross-asset model
    try:
        r = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{p_.quote(s)}?range=10y&interval=1d"))["chart"]["result"][0]
        q = r["indicators"].get("adjclose", [{}])[0].get("adjclose") or r["indicators"]["quote"][0]["close"]
        json.dump({"bars": [[t,c,c,c,c,0] for t,c in zip(r["timestamp"], q) if c]}, open(f"data/long_{s}.json","w"))
    except Exception as e:
        print("panjang", s, e)

for s in SYMS:  # 5-minute bars including pre/post market; display only, never used by the models
    try:
        if s == "IDR=X": continue
        r = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{p_.quote(s)}?range=5d&interval=1m&includePrePost=true"))["chart"]["result"][0]
        q = r["indicators"]["quote"][0]
        d = json.load(open(f"data/{s}.json"))
        d["ext"] = [[t,o,h,l,c,v or 0] for t,o,h,l,c,v in zip(r["timestamp"],q["open"],q["high"],q["low"],q["close"],q["volume"]) if None not in (o,h,l,c)]
        json.dump(d, open(f"data/{s}.json","w"))
    except Exception as e:
        print("ext", s, e)

bad = []  # every core asset must be present, long enough and recent
for s in U:
    try:
        b = json.load(open(f"data/{s}.json"))["bars"]
        if len(b) < (100 if s == "SPCX" else 600) or time.time() - b[-1][0] > 6 * 86400:
            bad.append(s)
    except FileNotFoundError:
        bad.append(s)
if bad:
    raise SystemExit(f"Data aset utama tidak lengkap: {bad}")

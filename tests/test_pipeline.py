"""Offline integration test on deterministic synthetic data. It proves the pipeline runs, not that it predicts."""
import json, os, random, shutil, subprocess, sys, tempfile, time
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work = tempfile.mkdtemp()
shutil.copytree(root, work, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".git", "data", "memory"))
os.chdir(work); os.makedirs("data")
random.seed(3); now = int(time.time())

def write(name, n, step):
    p, bars = 100.0, []
    for i in range(n):
        o = p; p *= 1 + random.gauss(0, .008)
        bars.append([now - (n - i) * step, o, max(o, p) * 1.002, min(o, p) * .998, p, 1000 + i % 7])
    json.dump({"bars": bars, "news": []}, open(f"data/{name}.json", "w"))

for s in ("PLTR", "SPCX", "LMT", "NVDA", "BTC-USD"):
    write(s, 3600, 3600); write(f"daily_{s}", 1200, 86400)

def run(*cmd, ok=True):
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    assert (r.returncode == 0) == ok, f"{cmd}: rc={r.returncode}\n{r.stdout[-500:]}{r.stderr[-1500:]}"
    print("lolos:", " ".join(cmd[1:3]), "" if ok else "(memang harus gagal)")

py = sys.executable
run(py, "validate.py", "data")
run(py, "research/engine.py", *[f"data/{s}.json" for s in ("PLTR", "SPCX", "LMT", "NVDA", "BTC-USD")])
run(py, "research/papers.py", *[f"data/daily_{s}.json" for s in ("PLTR", "SPCX", "LMT", "NVDA", "BTC-USD")])
run(py, "research/ml.py")
run(py, "validate.py", "reports")
run("node", "bot.js"); first = len(json.load(open("memory/log.json")))
run("node", "bot.js"); assert first == 5 == len(json.load(open("memory/log.json"))), "memori bot salah"
write("LMT", 50, 3600); run(py, "validate.py", "data", ok=False)          # too short
write("LMT", 3600, 3600); d = json.load(open("data/LMT.json"))
for b in d["bars"]: b[0] -= 30 * 86400
json.dump(d, open("data/LMT.json", "w")); run(py, "validate.py", "data", ok=False)  # stale
os.remove("data/report.json"); run(py, "validate.py", "reports", ok=False)  # missing report
print("tes pipeline lolos")

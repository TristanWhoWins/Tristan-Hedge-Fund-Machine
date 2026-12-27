"""Pooled walk-forward ML, 5-day direction.
Gu, Kelly, Xiu (RFS 2020): pooled nonlinear models; Krauss, Do, Huck (EJOR 2017): boosted trees on lagged returns.
Retrained each calendar year on earlier data only, with the label horizon purged."""
import glob, json
import numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier as GB
from sklearn.linear_model import LogisticRegression
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score
H, COST = 5, 0.0015

def csv(path, date="Date", close="Close"):
    d = pd.read_csv(path); t = pd.to_datetime(d[date].astype(str).str[:10], format="mixed")
    s = pd.Series(pd.to_numeric(d[close], errors="coerce").values, t).dropna()
    return s[~s.index.duplicated()].sort_index()

U = "/tmp/ds_us_stocks"
assets = {"NVDA": csv(f"{U}/nasdaq/NVDA/NVDA.csv"), "SPCX": csv(f"{U}/nasdaq/SPCX/SPCX.csv"),
          "PLTR": csv("/tmp/ds_p/Palantir_stock_history.csv")}
b = pd.concat([pd.read_csv(p) for p in glob.glob("/tmp/btc/data/*/*.csv*")])
assets["BTC"] = pd.Series(b.close.values, pd.to_datetime(b.timestamp, unit="s")).sort_index().resample("1D").last().dropna().loc["2014":].iloc[:-1]
for s in "AMD INTC AVGO QCOM MSFT AMZN GOOGL BA RTX NOC GD".split():  # training pool only
    f = glob.glob(f"{U}/*/{s}/{s}.csv")
    if f: assets["pool_" + s] = csv(f[0])

def frame(name, c):
    r = c.pct_change(); v = r.ewm(span=20, min_periods=10).std()
    X = pd.DataFrame({f"m{n}": (c / c.shift(n) - 1) / (v * n**.5) for n in (1, 5, 21, 63, 126, 252)})
    X["volr"] = r.rolling(5).std() / r.rolling(63, min_periods=20).std()
    X["dd"] = c / c.rolling(252, min_periods=20).max() - 1
    X["fwd"] = c.shift(-H) / c - 1; X["asset"] = name; X["end"] = X.index.to_series().shift(-H)
    return X.iloc[21:]

D = pd.concat([frame(k, v) for k, v in assets.items()]).rename_axis("t").reset_index()
F = [c for c in D.columns if c[0] == "m" or c in ("volr", "dd")]
D[F] = D[F].replace([np.inf, -np.inf], np.nan)
out = []
for year in range(2010, 2027):
    cut = pd.Timestamp(year, 1, 1)
    tr = D[(D.end < cut) & D.fwd.notna()]; te = D[(D.t >= cut) & (D.t.dt.year == year) & D.fwd.notna()]
    if te.empty: continue
    y = tr.fwd > 0
    gb = GB(max_depth=3, learning_rate=.03, max_iter=200, min_samples_leaf=300, early_stopping=False, random_state=1).fit(tr[F], y)
    lr = make_pipeline(SimpleImputer(), StandardScaler(), LogisticRegression(C=.1)).fit(tr[F], y)
    out.append(te.assign(p=(gb.predict_proba(te[F])[:, 1] + lr.predict_proba(te[F])[:, 1]) / 2, base=y.mean()))
P = pd.concat(out)

rep = {}; rng = np.random.default_rng(1)
for s in ("NVDA", "BTC", "PLTR", "SPCX", "LMT"):
    g = P[P.asset == s]
    if g.empty: rep[s] = {"error": "tidak ada data"}; continue
    y = (g.fwd > 0).astype(float)
    w = g.iloc[::H]; pos = (w.p > .5).astype(float)
    ret = pos * w.fwd - pos.diff().abs().fillna(pos.iloc[0]) * COST
    diff = (ret - w.fwd).values; n = len(diff); L = 4
    boot = [diff[(rng.integers(0, n, n // L + 1)[:, None] + np.arange(L)).ravel()[:n] % n].mean() for _ in range(3000)]
    per = (365 if s == "BTC" else 252) / H
    st = lambda x: dict(cagr=float((1 + x).prod() ** (per / len(x)) - 1), sharpe=float(x.mean() / x.std() * per**.5), maxdd=float((1 - (1 + x).cumprod() / (1 + x).cumprod().cummax().clip(lower=1)).max()))
    rep[s] = dict(start=str(g.t.iloc[0])[:10], end=str(g.t.iloc[-1])[:10], n=len(g), accuracy=float(((g.p > .5) == y).mean()),
        baseline=float(max(y.mean(), 1 - y.mean())), auc=float(roc_auc_score(y, g.p)), brier=float(((g.p - y)**2).mean()),
        brier_base=float(((g.base - y)**2).mean()), model=st(ret), hold=st(w.fwd),
        edge_ci=[float(np.percentile(boot, 2.5)), float(np.percentile(boot, 97.5))])
json.dump(rep, open("research/ml_report.json", "w"), indent=1)
print(len([k for k in assets]), "aset dalam pool")
for s, r in rep.items():
    if "error" in r: print(s, r); continue
    print(s, r["start"], r["end"], r["n"], *[round(r[k], 3) for k in ("accuracy", "baseline", "auc", "brier", "brier_base")],
          "model", [round(v, 2) for v in r["model"].values()], "hold", [round(v, 2) for v in r["hold"].values()], "ci", [round(v, 4) for v in r["edge_ci"]])

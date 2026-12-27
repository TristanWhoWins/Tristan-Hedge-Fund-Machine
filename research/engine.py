"""Walk-forward research on hourly bars. Usage: engine.py [--btc-csv FILE ...] | data/SYM.json ..."""
import json, os, sys
import numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier as GBC, HistGradientBoostingRegressor as GBR
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score, mean_absolute_error
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

H, COST = 12, 0.0015  # horizon in bars, fee + slippage per side
KW = dict(max_depth=3, learning_rate=0.03, max_iter=200, min_samples_leaf=200, random_state=1)

def features(d: pd.DataFrame) -> pd.DataFrame:
    """Causal features only: every value uses bars up to and including its own."""
    c, r = d.c, np.log(d.c).diff()
    X = pd.DataFrame(index=d.index)
    for n in (1, 6, 24, 168): X[f"ret{n}"] = np.log(c).diff(n)
    for n in (12, 48, 168): X[f"vol{n}"] = r.rolling(n).std()
    for n in (20, 50, 200): X[f"sma{n}"] = c / c.rolling(n).mean() - 1
    up = r.clip(lower=0).ewm(alpha=1/14).mean(); dn = (-r.clip(upper=0)).ewm(alpha=1/14).mean()
    X["rsi"] = up / (up + dn)
    m = c.ewm(span=12).mean() - c.ewm(span=26).mean()
    X["macd"] = (m - m.ewm(span=9).mean()) / c
    lo, hi = d.l.rolling(14).min(), d.h.rolling(14).max()
    X["stoch"] = (c - lo) / (hi - lo)
    X["atr"] = (d.h - d.l).rolling(14).mean() / c
    X["rvol"] = d.v / d.v.rolling(48).mean()
    return X.replace([np.inf, -np.inf], np.nan)

def metrics(r: np.ndarray, per_year: float) -> dict:
    """Per-window returns (zeros included) to risk statistics; block-bootstrap CI."""
    t = r[r != 0]; eq = np.cumprod(1 + r); rng = np.random.default_rng(1); L = 8
    boot = [r[(rng.integers(0, len(r), len(r)//L + 1)[:, None] + np.arange(L)).ravel()[:len(r)] % len(r)].mean() for _ in range(2000)]
    down = np.sqrt(np.mean(np.minimum(r, 0)**2))
    return dict(trades=len(t), net=eq[-1]-1, win=(t > 0).mean() if len(t) else 0,
        pf=t[t > 0].sum()/-t[t < 0].sum() if (t < 0).any() else 0, expectancy=t.mean() if len(t) else 0,
        sharpe=r.mean()/r.std()*per_year**.5 if r.std() else 0, sortino=r.mean()/down*per_year**.5 if down else 0,
        maxdd=(1-eq/np.maximum.accumulate(np.maximum(eq, 1))).max(), ci_low=np.percentile(boot, 2.5), ci_high=np.percentile(boot, 97.5))

def study(d: pd.DataFrame, per_year: float) -> dict:
    X = features(d); c = d.c.values; n = len(d)
    fut = lambda s, f: getattr(s[::-1].rolling(H), f)()[::-1].shift(-1)
    y = pd.DataFrame({"ret": d.c.shift(-H)/d.c-1, "lo": fut(d.l, "min")/d.c-1, "hi": fut(d.h, "max")/d.c-1,
                      "vol": fut(np.log(d.c).diff(), "std")}, index=d.index)
    ok = (X.notna().all(axis=1) & y.notna().all(axis=1)).values
    band = .5 * X.vol168.values * H**.5
    lab = np.where(y.ret > band, 2, np.where(y.ret < -band, 0, 1))
    start = int(n*.5); edges = np.linspace(start, n, 7).astype(int); out = []
    for a, z in zip(edges[:-1], edges[1:]):
        tr = np.where(ok[:a-H])[0]; te = np.where(ok[a:z])[0] + a  # purge H bars
        Xtr, Xte = X.iloc[tr], X.iloc[te]; row = pd.DataFrame(index=te)
        lr = make_pipeline(StandardScaler(), LogisticRegression(C=.1, max_iter=1000)).fit(Xtr, lab[tr])
        gb = GBC(**KW, early_stopping=False).fit(Xtr, lab[tr])
        P = (lr.predict_proba(Xte) + gb.predict_proba(Xte))/2
        row[["bear", "neu", "bull"]] = P
        row["major"] = np.bincount(lab[tr]).argmax()
        for name, col, q in (("lo", "lo", .6), ("hi", "hi", .4), ("q10", "ret", .1), ("q50", "ret", .5), ("q90", "ret", .9)):
            row[name] = GBR(loss="quantile", quantile=q, **KW).fit(Xtr, y[col].iloc[tr]).predict(Xte)
        row["vol"] = Ridge(alpha=1).fit(Xtr[["vol12","vol48","vol168","atr"]], y.vol.iloc[tr]).predict(Xte[["vol12","vol48","vol168","atr"]])
        out.append(row)
    p = pd.concat(out); i = p.index.values; L = lab[i]; ret = y.ret.values[i]
    pred = p[["bear","neu","bull"]].values.argmax(1)
    pin = lambda q, f: float(np.mean(np.maximum(q*(ret-f), (q-1)*(ret-f))))
    model = dict(samples=len(p), accuracy=accuracy_score(L, pred), baseline=accuracy_score(L, p.major), f1=f1_score(L, pred, average="macro"),
        auc_bull=roc_auc_score(L == 2, p.bull), brier=float(np.mean((p.bull-(L == 2))**2)), brier_base=float(np.var(L == 2)),
        coverage80=float(np.mean((ret >= p.q10) & (ret <= p.q90))), pinball50=pin(.5, p.q50), pinball50_zero=pin(.5, 0*ret),
        vol_mae=mean_absolute_error(y.vol.values[i], p.vol), vol_mae_naive=mean_absolute_error(y.vol.values[i], X.vol12.values[i]))
    w = p.iloc[::H]  # non-overlapping decisions
    signal, zone, hold = [], [], []
    for t, s in w.iterrows():
        next_ = d.iloc[t+1:t+1+H]; real = next_.c.iloc[-1]/c[t]-1
        hold.append(real)
        signal.append((1+real)*(1-COST)/(1+COST)-1 if s.bull-s.bear > .1 else 0)
        entry, tp = c[t]*(1+s.lo), c[t]*(1+s.hi); stop = entry-(tp-entry); buy = sell = None
        for o, h, l in zip(next_.o, next_.h, next_.l):
            fresh = buy is None
            if fresh:
                if tp <= entry*(1+2*COST) or l > entry*(1-COST): continue
                buy = min(o, entry)
            if l <= stop: sell = min(buy if fresh else o, stop); break
            if not fresh and h >= tp: sell = max(o, tp); break
        if buy is not None and sell is None: sell = next_.c.iloc[-1]
        zone.append(sell*(1-COST)/(buy*(1+COST))-1 if buy is not None else 0)
    hold = np.array(hold); hold[0] = (1+hold[0])*(1-COST)-1; hold[-1] = (1+hold[-1])*(1-COST)-1
    k = per_year/H
    mom = (d.c/d.c.shift(720)-1).values[w.index]; vol = X.vol168.values; hv = vol[w.index] > np.quantile(vol[168:start], .75)
    reg = {"bull": mom > .1, "bear": mom < -.1, "sideways": np.abs(mom) <= .1, "volatil tinggi": hv}
    arr = {"signal": np.array(signal), "zone": np.array(zone), "hold": hold}
    regimes = {g: dict(windows=int(m.sum()), **{n: float(np.prod(1+v[m])-1) for n, v in arr.items()}) for g, m in reg.items()}
    tail = {n: dict(var95=float(-np.quantile(v, .05)), cvar95=float(-v[v <= np.quantile(v, .05)].mean())) for n, v in arr.items()}
    return dict(regimes=regimes, tail=tail, start=str(d.t.iloc[start])[:10], end=str(d.t.iloc[-1])[:10], model=model,
        strategies={"Sinyal arah (long)": metrics(np.array(signal), k), "Limit zona": metrics(np.array(zone), k), "Beli dan tahan": metrics(hold, k)})

def load(path: str):
    if path.endswith(".csv") or path.endswith(".gz"):
        m = pd.read_csv(path); m.columns = [x.lower() for x in m.columns]
        m.index = pd.to_datetime(m.timestamp, unit="s")
        return m.resample("1h").agg({"open":"first","high":"max","low":"min","close":"last","volume":"sum"})
    b = pd.DataFrame(json.load(open(path))["bars"], columns=["timestamp","open","high","low","close","volume"])
    b.index = pd.to_datetime(b.timestamp, unit="s")
    return b.drop(columns="timestamp")

def prepare(frames) -> pd.DataFrame:
    d = pd.concat(frames).sort_index(); d = d[~d.index.duplicated(keep="last")].dropna()
    d.columns = list("ohlcv"); d = d[(d.l > 0) & (d.h >= d.l)].iloc[:-1]
    return d.rename_axis("t").reset_index()

if __name__ == "__main__":
    args = sys.argv[1:]; csv = args[:1] == ["--btc-csv"]
    jobs = {"BTC-USD": args[1:]} if csv else {os.path.basename(a)[:-5]: [a] for a in args}
    report = {}
    for sym, paths in jobs.items():
        d = prepare([load(x) for x in paths])
        if csv: d = d.iloc[-24*365*3:].reset_index(drop=True)
        if len(d) < 1500: report[sym] = {"error": f"data kurang ({len(d)} bar)"}; continue
        report[sym] = study(d, 24*365 if sym == "BTC-USD" else 252*7)
    os.makedirs("data", exist_ok=True)
    json.dump(report, open("data/report.json", "w"), indent=1, default=float)
    print(json.dumps(report, indent=1, default=lambda v: round(float(v), 4)))

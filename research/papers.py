"""Daily long/flat models with fixed, published parameters (no tuning on test data).
Momentum: Moskowitz, Ooi, Pedersen (JFE 2012); Liu, Tsyvinski (RFS 2021)
Volatility: Corsi HAR (J. Fin. Econometrics 2009); sizing: Moreira, Muir (J. Finance 2017)
Intervals: split conformal on volatility-scaled residuals (Lei et al., JASA 2018)
Deflated Sharpe: Bailey, Lopez de Prado (J. Portfolio Management 2014)"""
import json, sys
import numpy as np, pandas as pd
from statistics import NormalDist

N, COST = NormalDist(), 0.0015

def har(r2):
    """1-day variance forecast: OLS refit every 21 days on an expanding window, past data only."""
    X = np.column_stack([np.ones(len(r2)), r2, r2.rolling(5).mean(), r2.rolling(22).mean()])
    y = r2.shift(-1).values; out = np.full(len(r2), np.nan)
    for a in range(300, len(r2), 21):
        ok = np.arange(22, a - 1)
        beta = np.linalg.lstsq(X[ok], y[ok], rcond=None)[0]
        out[a:a+21] = X[a:a+21] @ beta
    floor = r2.expanding(30).mean() * 0.1
    return pd.Series(np.fmax(out, floor.values), r2.index).where(~np.isnan(out))

def stats(x, per):
    eq = (1 + x).cumprod()
    return dict(cagr=eq.iloc[-1] ** (per / len(x)) - 1, sharpe=x.mean() / x.std() * per ** .5 if x.std() else 0,
                maxdd=(1 - eq / eq.cummax().clip(lower=1)).max())

def deflated(x, trial_sharpes):
    """Probability the true Sharpe beats the best expected from this many random trials."""
    k, sr, n = len(trial_sharpes), x.mean() / x.std(), len(x)
    g = 0.5772156649
    sr0 = np.std(trial_sharpes, ddof=1) * ((1 - g) * N.inv_cdf(1 - 1/k) + g * N.inv_cdf(1 - 1/(k * np.e)))
    z = (x - x.mean()) / x.std(ddof=0)
    den = max(1e-9, 1 - (z**3).mean() * sr + ((z**4).mean() - 1) / 4 * sr**2) ** .5
    return N.cdf((sr - sr0) * (n - 1) ** .5 / den)

def study(close, per):
    r = close.pct_change().fillna(0); var = har(r**2); vol = var ** .5
    size = (vol.expanding().median() / vol).clip(upper=1)
    pos = {f"Momentum {L} hari": (close > close.shift(L)).astype(float) for L in (7, 14, 28, 252)}
    pos.update({f"{k} + ukuran HAR": v * size for k, v in list(pos.items())})
    pos["Beli dan tahan"] = pd.Series(1.0, close.index)
    start = var.first_valid_index(); ret = {}
    for k, w in pos.items():
        held = w.shift(1).fillna(0)  # decide at close t, earn t+1
        ret[k] = (held * r - held.diff().abs().fillna(0) * COST).loc[start:]
    trials = [x.mean() / x.std() for k, x in ret.items() if k != "Beli dan tahan"]
    rows = {}
    for k, x in ret.items():
        last = x.iloc[-int(1.5 * per):]
        rows[k] = dict(**stats(x, per), recent=stats(last, per), dsr=deflated(x, trials), today=float(pos[k].iloc[-1]))
    # conformal 80% range for the next day
    s = (r.shift(-1).abs() / vol).dropna()
    q = s.rolling(500, min_periods=200).quantile(.8).shift(1)
    cover = float((s <= q)[q.notna()].mean()); half = float(s.iloc[-500:].quantile(.8) * vol.iloc[-1])
    real = (r**2).shift(-1)
    mse = lambda f: float(((real - f)**2).loc[start:].mean())
    return dict(start=str(start)[:10], end=str(close.index[-1])[:10], strategies=rows, coverage80=cover,
                har_vs_naive=1 - mse(var) / mse(r**2), price=float(close.iloc[-1]),
                low=float(close.iloc[-1] * (1 - half)), high=float(close.iloc[-1] * (1 + half)))

def load(path):
    if ".csv" in path:
        d = pd.read_csv(path); return pd.Series(d.close.values, pd.to_datetime(d.timestamp, unit="s"))
    b = json.load(open(path))["bars"]
    return pd.Series([x[4] for x in b], pd.to_datetime([x[0] for x in b], unit="s"))

if __name__ == "__main__":
    a = sys.argv[1:]; out = {}
    jobs = {"BTC-USD": a[1:]} if a[:1] == ["--btc-csv"] else {p.split("daily_")[1][:-5]: [p] for p in a}
    for s, paths in jobs.items():
        c = pd.concat([load(p) for p in paths]).sort_index()
        c = c[~c.index.duplicated(keep="last")]
        c = c.resample("1D").last().dropna().iloc[:-1]  # drop the unfinished day
        if s == "BTC-USD": c = c.loc["2014":]
        out[s] = study(c, 365 if s == "BTC-USD" else 252) if len(c) > 700 else {"error": f"riwayat kurang ({len(c)} hari)"}
    json.dump(out, open("research/btc_papers.json" if a[0] == "--btc-csv" else "data/papers.json", "w"), default=float)

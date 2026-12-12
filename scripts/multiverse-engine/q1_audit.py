# Q1 bug audit / decomposition (EXPLORATORY, not a rescue: the registered gate stays as scored).
# Per market: detector AUC with mirrored universes (as registered) vs unmirrored, and each feature alone.
import psutil, sys, json, pathlib; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
R = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(R / "scripts" / "multiverse-engine"))
import numpy as np, common as C
from multiverse import Panel, Universe
from realism import series, window_features
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import cross_val_score, StratifiedKFold
NAMES = ["log mean RV", "sd log RV", "|r| ac1", "kurtosis", "mean range/sigma", "max drawdown"]
insts = sys.argv[1:]
panel = Panel.load(insts)
out = {}
def auc(X, y):
    ok = np.all(np.isfinite(X), axis=1)
    cv = StratifiedKFold(5, shuffle=True, random_state=C.SEED)
    return float(cross_val_score(HistGradientBoostingClassifier(random_state=C.SEED), X[ok], y[ok], cv=cv, scoring="roc_auc").mean())
for flip in (True, False):
    rng = np.random.default_rng(C.SEED)
    u = Universe.draw(panel, rng, flip=flip)
    for i, inst in enumerate(panel.insts):
        fr = window_features(*series(panel, i, False)); fs = window_features(*series(u, i, True))
        X = np.vstack([fr, fs]); y = np.r_[np.ones(len(fr)), np.zeros(len(fs))]
        row = out.setdefault(inst, {})
        row["mirrored" if flip else "unmirrored"] = round(auc(X, y), 3)
        if flip: row["by_feature"] = {n: round(auc(X[:, [j]], y), 3) for j, n in enumerate(NAMES)}
        if flip: row["drawdown_real_vs_syn"] = [round(float(np.median(fr[:, 5])), 2), round(float(np.median(fs[:, 5])), 2)]
        print(inst, json.dumps(row), flush=True)
(R / "analysis" / "output" / "multiverse-engine" / "q1_audit.json").write_text(json.dumps(out, indent=1))

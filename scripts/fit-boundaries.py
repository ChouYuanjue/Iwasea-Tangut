import gzip, json, sys
from pathlib import Path
from sklearn.linear_model import LogisticRegression

out = Path(sys.argv[1])
X = json.loads((out / "features.json").read_text())
reg = LogisticRegression(max_iter=1000, C=0.25).fit(
    [x for y, x in X], [y for y, x in X]
)
m = json.load(gzip.open(out / "phonetic.json.gz"))
m["whole"] = {"intercept": float(reg.intercept_[0]), "weights": reg.coef_[0].tolist()}
with gzip.open(out / "ranked.json.gz", "wt", encoding="utf8") as f:
    json.dump(m, f, ensure_ascii=False)

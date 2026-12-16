import json
import math
import os

BASE_PATH = r"d:\4_1\bd-vocab-platform\data\interim\wordnet_base.json"
OUT_DIR = r"d:\4_1\bd-vocab-platform\data\interim"


def main():
    with open(BASE_PATH, "r", encoding="utf-8") as f:
        base = json.load(f)

    keys = sorted(base.keys())
    n_slices = 6
    chunk = math.ceil(len(keys) / n_slices)

    for i in range(n_slices):
        sub_keys = keys[i * chunk : (i + 1) * chunk]
        payload = [base[k] for k in sub_keys]
        p = os.path.join(OUT_DIR, f"finish_in_{i+1}.json")
        with open(p, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        unmatched = sum(1 for x in payload if not x["wnMatched"])
        no_ex = sum(1 for x in payload if not x["exampleSentence"])
        print(f"finish_in_{i+1}.json: {len(payload)} items (unmatched WN={unmatched}, no example={no_ex})")


if __name__ == "__main__":
    main()

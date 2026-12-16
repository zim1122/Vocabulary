import json
import math
import os
import re

MERGED_PATH = r"d:\4_1\bd-vocab-platform\data\interim\book1_merged.json"
OUT_DIR = r"d:\4_1\bd-vocab-platform\data\interim"


def main():
    with open(MERGED_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    unique = {}
    for sec in data["part1Sections"]:
        for b in sec["bullets"]:
            for e in b["entries"]:
                w = e["word"].strip()
                k = re.sub(r"\s+", " ", w.lower())
                if k not in unique:
                    unique[k] = {
                        "key": k,
                        "word": w,
                        "bengaliMeaning": e.get("bengaliMeaning", ""),
                        "englishNote": e.get("englishNote", ""),
                        "synonymsFromBook": list(e.get("synonymsFromBook") or []),
                        "antonymsFromBook": list(e.get("antonymsFromBook") or []),
                        "entryType": e.get("entryType", "word"),
                        "sampleRaw": b.get("rawText", ""),
                    }
                else:
                    cur = unique[k]
                    if not cur["bengaliMeaning"] and e.get("bengaliMeaning"):
                        cur["bengaliMeaning"] = e["bengaliMeaning"]
                    if not cur["englishNote"] and e.get("englishNote"):
                        cur["englishNote"] = e["englishNote"]
                    for s in e.get("synonymsFromBook") or []:
                        if s not in cur["synonymsFromBook"]:
                            cur["synonymsFromBook"].append(s)
                    for a in e.get("antonymsFromBook") or []:
                        if a not in cur["antonymsFromBook"]:
                            cur["antonymsFromBook"].append(a)

    items = [unique[k] for k in sorted(unique.keys())]
    num_slices = 10
    chunk_size = math.ceil(len(items) / num_slices)
    os.makedirs(OUT_DIR, exist_ok=True)

    for i in range(num_slices):
        chunk = items[i * chunk_size : (i + 1) * chunk_size]
        out_path = os.path.join(OUT_DIR, f"enrich_input_{i+1:02d}.json")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(chunk, f, ensure_ascii=False, indent=2)
        print(f"Slice {i+1:02d}: {len(chunk)} words -> {out_path}")

    print(f"Total unique normalized headwords sliced: {len(items)}")


if __name__ == "__main__":
    main()

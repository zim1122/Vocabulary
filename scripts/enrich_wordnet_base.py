import json
import os
import re
import glob
import nltk
nltk.data.path.insert(0, r"C:\Users\HP\.gemini\antigravity\brain\86d0dabf-7792-42d8-a4ab-f91516368b00\scratch\nltk_data")
from nltk.corpus import wordnet as wn
from nltk.corpus import cmudict

INTERIM_DIR = r"d:\4_1\bd-vocab-platform\data\interim"
OUT_PATH = os.path.join(INTERIM_DIR, "wordnet_base.json")

ARPABET_TO_IPA = {
    "AA": "ɑː", "AE": "æ", "AH": "ʌ", "AH0": "ə", "AO": "ɔː",
    "AW": "aʊ", "AY": "aɪ", "B": "b", "CH": "tʃ", "D": "d",
    "DH": "ð", "EH": "ɛ", "ER": "ɜːr", "ER0": "ər", "EY": "eɪ",
    "F": "f", "G": "ɡ", "HH": "h", "IH": "ɪ", "IY": "iː",
    "JH": "dʒ", "K": "k", "L": "l", "M": "m", "N": "n",
    "NG": "ŋ", "OW": "oʊ", "OY": "ɔɪ", "P": "p", "R": "r",
    "S": "s", "SH": "ʃ", "T": "t", "TH": "θ", "UH": "ʊ",
    "UW": "uː", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ",
}

POS_MAP = {
    "n": "Noun",
    "v": "Verb",
    "a": "Adjective",
    "s": "Adjective",
    "r": "Adverb",
}


def arpabet_to_ipa(phones):
    out = []
    for p in phones:
        if p in ARPABET_TO_IPA:
            out.append(ARPABET_TO_IPA[p])
        else:
            stress = ""
            if p[-1] in ("1", "2"):
                stress = "ˈ" if p[-1] == "1" else "ˌ"
                base = p[:-1]
                out.append(stress + ARPABET_TO_IPA.get(base, base.lower()))
            elif p[-1] == "0":
                base = p[:-1]
                out.append(ARPABET_TO_IPA.get(p, ARPABET_TO_IPA.get(base, base.lower())))
            else:
                out.append(ARPABET_TO_IPA.get(p, p.lower()))
    return "/" + "".join(out) + "/"


def pick_best_synset(word, hint_text=""):
    synsets = wn.synsets(word)
    if not synsets and "_" in word:
        synsets = wn.synsets(word.replace("_", "-"))
    if not synsets:
        return None, []
    hint_words = set(re.findall(r"[a-z]+", hint_text.lower()))
    scored = []
    for idx, ss in enumerate(synsets):
        score = max(0, 10 - idx)
        def_words = set(re.findall(r"[a-z]+", ss.definition().lower()))
        lem_words = {l.name().lower().replace("_", " ") for l in ss.lemmas()}
        score += len(hint_words & def_words) * 8
        for h in hint_words:
            if h in lem_words:
                score += 15
        if ss.examples():
            score += 3
        scored.append((score, ss))
    scored.sort(key=lambda x: -x[0])
    return scored[0][1], [s[1] for s in scored]


def estimate_difficulty(word, syns_len):
    w = word.strip().lower()
    if " " in w or ":" in w:
        return "medium"
    if len(w) <= 6 and syns_len <= 1:
        return "easy"
    if len(w) >= 10 or w.endswith(("ous", "ism", "ity", "tion", "ary", "ate")) and len(w) >= 9:
        return "hard"
    return "medium"


def infer_topic_tags(lexname, word, pos):
    tags = []
    if lexname:
        if "act" in lexname or "change" in lexname or "motion" in lexname:
            tags.append("Action & Change")
        elif "feeling" in lexname or "emotion" in lexname or "cognition" in lexname:
            tags.append("Mind & Behavior")
        elif "communication" in lexname:
            tags.append("Communication")
        elif "possession" in lexname or "quantity" in lexname:
            tags.append("Finance & Quantity")
        elif "person" in lexname or "group" in lexname:
            tags.append("People & Society")
        elif "artifact" in lexname or "object" in lexname:
            tags.append("Objects & Craft")
        elif "state" in lexname or "attribute" in lexname:
            tags.append("Qualities & States")
    if not tags:
        if pos in ("Phrasal Verb", "Idiom"):
            tags.append("Idioms & Phrasal Verbs")
        else:
            tags.append("Bank Exam Core")
    return tags[:2]


def main():
    try:
        wn.synsets("test")
    except LookupError:
        nltk.download("wordnet", quiet=True)
        nltk.download("omw-1.4", quiet=True)
    try:
        cmu = cmudict.dict()
    except LookupError:
        nltk.download("cmudict", quiet=True)
        cmu = cmudict.dict()

    inputs = []
    for p in sorted(glob.glob(os.path.join(INTERIM_DIR, "enrich_input_*.json"))):
        with open(p, "r", encoding="utf-8") as f:
            inputs.extend(json.load(f))

    out = {}
    matched_wn = 0
    matched_ipa = 0

    for item in inputs:
        key = item["key"]
        raw_word = item["word"]
        hint = " ".join(
            [item.get("englishNote", ""), " ".join(item.get("synonymsFromBook", []))]
        )
        lookup = re.sub(r"\s+", "_", key.split("=")[0].split(":")[0].strip())
        lookup_clean = re.sub(r"[^a-zA-Z_-]", "", lookup)

        best_ss, all_ss = pick_best_synset(lookup_clean, hint)
        if not best_ss and "_" in lookup_clean:
            first_tok = lookup_clean.split("_")[0]
            best_ss, all_ss = pick_best_synset(first_tok, hint)
            # Only use first token if not a multi-word idiom/phrasal verb
            if item.get("entryType") in ("idiom", "phrasal_verb") or " " in raw_word:
                best_ss, all_ss = None, []

        # IPA lookup
        ipa = ""
        base_tok = re.sub(r"[^a-z]", "", raw_word.lower().split()[0])
        if base_tok in cmu:
            ipa = arpabet_to_ipa(cmu[base_tok][0])
            matched_ipa += 1

        if best_ss:
            matched_wn += 1
            pos = POS_MAP.get(best_ss.pos(), "Vocabulary")
            defn = best_ss.definition().strip()
            if defn:
                defn = defn[0].upper() + defn[1:]
                if not defn.endswith("."):
                    defn += "."

            syns = []
            ants = []
            family = []
            examples = []

            for ss in all_ss[:3]:
                for lem in ss.lemmas():
                    lname = lem.name().replace("_", " ")
                    if lname.lower() != raw_word.lower() and lname not in syns:
                        syns.append(lname)
                    for ant in lem.antonyms():
                        aname = ant.name().replace("_", " ")
                        if aname.lower() != raw_word.lower() and aname not in ants:
                            ants.append(aname)
                    for drv in lem.derivationally_related_forms():
                        dname = drv.name().replace("_", " ")
                        if dname.lower() != raw_word.lower() and dname not in family:
                            family.append(dname)
                for ex in ss.examples():
                    if ex and ex not in examples:
                        examples.append(ex)

            for bs in item.get("synonymsFromBook", []):
                if bs and bs.lower() != raw_word.lower() and bs not in syns:
                    syns.insert(0, bs)
            for ba in item.get("antonymsFromBook", []):
                if ba and ba.lower() != raw_word.lower() and ba not in ants:
                    ants.insert(0, ba)

            ex_sent = ""
            for ex in examples:
                if lookup_clean.lower() in ex.lower() or base_tok in ex.lower():
                    ex_sent = ex[0].upper() + ex[1:]
                    if not ex_sent.endswith((".", "!", "?")):
                        ex_sent += "."
                    break
            if not ex_sent and examples:
                ex_sent = examples[0][0].upper() + examples[0][1:]
                if not ex_sent.endswith((".", "!", "?")):
                    ex_sent += "."

            out[key] = {
                "key": key,
                "word": raw_word,
                "bengaliMeaningBook": item.get("bengaliMeaning", ""),
                "englishNoteBook": item.get("englishNote", ""),
                "wnMatched": True,
                "englishDefinition": defn,
                "partOfSpeech": pos,
                "ipa": ipa,
                "wordFamily": family[:4],
                "synonyms": syns[:5],
                "antonyms": ants[:4],
                "exampleSentence": ex_sent,
                "difficulty": estimate_difficulty(raw_word, len(all_ss)),
                "topicTags": infer_topic_tags(best_ss.lexname(), raw_word, pos),
            }
        else:
            out[key] = {
                "key": key,
                "word": raw_word,
                "bengaliMeaningBook": item.get("bengaliMeaning", ""),
                "englishNoteBook": item.get("englishNote", ""),
                "wnMatched": False,
                "englishDefinition": item.get("englishNote", ""),
                "partOfSpeech": "Phrasal Verb" if item.get("entryType") == "phrasal_verb" else ("Idiom" if item.get("entryType") == "idiom" else ""),
                "ipa": ipa,
                "wordFamily": [],
                "synonyms": list(item.get("synonymsFromBook", []))[:5],
                "antonyms": list(item.get("antonymsFromBook", []))[:4],
                "exampleSentence": "",
                "difficulty": estimate_difficulty(raw_word, 1),
                "topicTags": ["Idioms & Phrasal Verbs"] if " " in raw_word else ["Bank Exam Core"],
            }

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    print(f"Total keys: {len(out)} | WordNet matched: {matched_wn} | IPA matched: {matched_ipa} | Unmatched WN: {len(out) - matched_wn}")


if __name__ == "__main__":
    main()

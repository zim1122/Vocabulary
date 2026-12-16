import json
import os
import re
from collections import Counter

RAW_DIR = r"d:\4_1\bd-vocab-platform\data\raw"
OUT_PATH = r"d:\4_1\bd-vocab-platform\data\interim\book1_merged.json"

P1_BATCHES = ["p1_a.json", "p1_b.json", "p1_c.json", "p1_d.json", "p1_e.json", "p1_f.json"]
P2_BATCHES = ["p2_a.json", "p2_b.json", "p2_c.json", "p2_d.json", "p2_e.json", "p2_f.json"]

GOVT_BANK_KEYWORDS = [
    "bangladesh bank",
    "bagladesh bank",
    "bangladesh band",
    "sonali",
    "janata",
    "agrani",
    "rupali",
    "rakub",
    "rajshahi krishi",
    "krishi bank",
    "bdbl",
    "bangladesh development bank",
    "basic bank",
    "bhbfc",
    "house building",
    "karmasangsthan",
    "karmashongsthan",
    "icb",
    "investment corporation",
    "probasy kalyan",
    "probashi kallyan",
]


def infer_bank_type(org, heading, explicit=None):
    if explicit in ("govt_bank", "private_bank"):
        return explicit
    text = f"{org} {heading}".lower()
    if any(k in text for k in GOVT_BANK_KEYWORDS):
        return "govt_bank"
    return "private_bank"


def parse_pdf_page(val):
    if val is None:
        return None
    if isinstance(val, int):
        return val
    m = re.search(r"\d+", str(val))
    return int(m.group(0)) if m else None


def parse_book_pages(val):
    if val is None:
        return []
    if isinstance(val, list):
        return [str(x).strip() for x in val if str(x).strip()]
    return [str(val).strip()] if str(val).strip() else []


def load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def normalize_entry(e):
    word = str(e.get("word") or "").strip()
    # Clean up trailing punctuation on word if captured like "Acumen ="
    word_clean = re.sub(r"\s*[=–-]+\s*$", "", word).strip()
    bengali = str(e.get("bengaliMeaning") or e.get("meaning") or "").strip()
    english_note = str(
        e.get("englishNote") or e.get("englishMeaning") or e.get("englishDefinition") or ""
    ).strip()
    syns = (
        e.get("synonymsFromBook")
        if e.get("synonymsFromBook") is not None
        else (e.get("synonyms") or [])
    )
    ants = (
        e.get("antonymsFromBook")
        if e.get("antonymsFromBook") is not None
        else (e.get("antonyms") or [])
    )
    related = e.get("relatedWords") or e.get("relatedTerms") or []
    entry_type = str(e.get("entryType") or "word").strip()
    raw_clause = str(e.get("rawClause") or e.get("rawEntry") or "").strip()

    # Check if meaning contains English definition only (when bengali has no Bengali script)
    if bengali and not english_note and not re.search(r"[\u0980-\u09FF]", bengali):
        english_note = bengali

    return {
        "word": word_clean or word,
        "bengaliMeaning": bengali,
        "englishNote": english_note,
        "synonymsFromBook": [str(s).strip() for s in syns if s and str(s).strip()],
        "antonymsFromBook": [str(a).strip() for a in ants if a and str(a).strip()],
        "relatedWords": [str(r).strip() for r in related if r and str(r).strip()],
        "entryType": entry_type,
        "rawClause": raw_clause,
        "editorialNote": str(e.get("editorialNote") or "").strip(),
    }


def merge_part1():
    cover = None
    page_notes = {}
    sections_by_num = {}
    ordered_nums = []

    for fname in P1_BATCHES:
        fpath = os.path.join(RAW_DIR, fname)
        if not os.path.exists(fpath):
            raise FileNotFoundError(f"Missing Part 1 batch file: {fpath}")
        data = load_json(fpath)
        if data.get("cover") and not cover:
            cover = data["cover"]
        if data.get("pageNotes"):
            page_notes.update(data["pageNotes"])

        for sec in data.get("sections", []):
            sec_num = str(sec.get("sectionNumber") or "").strip()
            if not sec_num:
                raise ValueError(f"Empty sectionNumber in {fname}")

            sec_pdf_pages = []
            for p in sec.get("pdfPages") or ([sec.get("pdfPage")] if sec.get("pdfPage") is not None else []):
                pn = parse_pdf_page(p)
                if pn and pn not in sec_pdf_pages:
                    sec_pdf_pages.append(pn)

            sec_book_pages = parse_book_pages(sec.get("bookPages") or sec.get("bookPage"))
            default_pdf_page = sec_pdf_pages[0] if sec_pdf_pages else None
            default_book_page = sec_book_pages[0] if sec_book_pages else ""

            bullets = sec.get("bullets", [])
            norm_bullets = []
            for idx, b in enumerate(bullets, start=1):
                bp_num = parse_pdf_page(b.get("pdfPage")) or default_pdf_page
                bb_page = str(b.get("bookPage") or default_book_page or "").strip()
                if bp_num and bp_num not in sec_pdf_pages:
                    sec_pdf_pages.append(bp_num)
                if bb_page and bb_page not in sec_book_pages:
                    sec_book_pages.append(bb_page)
                norm_bullets.append({
                    "bulletIndex": b.get("bulletIndex") or idx,
                    "pdfPage": bp_num,
                    "bookPage": bb_page,
                    "rawText": str(b.get("rawText") or "").strip(),
                    "editorialNote": str(b.get("editorialNote") or "").strip(),
                    "entries": [normalize_entry(en) for en in b.get("entries", [])],
                })

            if sec_num in sections_by_num:
                existing = sections_by_num[sec_num]
                for p in sec_pdf_pages:
                    if p not in existing["pdfPages"]:
                        existing["pdfPages"].append(p)
                for bp in sec_book_pages:
                    if bp not in existing["bookPages"]:
                        existing["bookPages"].append(bp)
                existing["bullets"].extend(norm_bullets)
                for idx, nb in enumerate(existing["bullets"], start=1):
                    nb["bulletIndex"] = idx
            else:
                ordered_nums.append(sec_num)
                org = str(sec.get("organization") or "").strip()
                heading = str(sec.get("originalHeading") or "").strip()
                sections_by_num[sec_num] = {
                    "sectionNumber": sec_num,
                    "originalHeading": heading,
                    "normalizedExamName": str(sec.get("normalizedExamName") or "").strip(),
                    "organization": org,
                    "position": str(sec.get("position") or "").strip(),
                    "year": sec.get("year"),
                    "bankType": infer_bank_type(org, heading, sec.get("bankType")),
                    "pdfPages": sec_pdf_pages,
                    "bookPages": sec_book_pages,
                    "bullets": norm_bullets,
                }

    sections = [sections_by_num[n] for n in ordered_nums]
    return cover, page_notes, sections


def normalize_question(q, fallback_exam):
    orig_num = str(q.get("originalNumber") or q.get("questionNumber") or "").strip()
    ukey = str(q.get("uniqueKey") or "").strip()
    if not ukey:
        raise ValueError(f"Question missing uniqueKey: {q}")

    raw_opts = q.get("options")
    opts = []
    if isinstance(raw_opts, dict):
        for k in sorted(raw_opts.keys()):
            opts.append({"key": str(k).strip().lower(), "text": str(raw_opts[k] or "").strip()})
    elif isinstance(raw_opts, list):
        for o in raw_opts:
            if isinstance(o, dict):
                opts.append({
                    "key": str(o.get("key") or "").strip().lower(),
                    "text": str(o.get("text") or "").strip(),
                })

    sol_obj = q.get("solution") if isinstance(q.get("solution"), dict) else None
    raw_table = q.get("solutionTable") if q.get("solutionTable") is not None else (sol_obj.get("tableRows") if sol_obj else [])
    sol_table = []
    for row in (raw_table or []):
        meaning = str(row.get("meaning") or row.get("englishMeaning") or "").strip()
        if row.get("meaning") and row.get("englishMeaning") and row.get("meaning") != row.get("englishMeaning"):
            meaning = f"{row['meaning']} ({row['englishMeaning']})"
        sol_table.append({
            "word": str(row.get("word") or "").strip(),
            "meaning": meaning,
            "synonym": str(row.get("synonym") or "").strip(),
            "rawCell": str(row.get("rawCell") or "").strip(),
        })

    inline_vocab = q.get("inlineVocab") if q.get("inlineVocab") is not None else (sol_obj.get("inlineVocab") if sol_obj else [])
    sol_exp = str(
        q.get("solutionExplanation")
        or (sol_obj.get("prose") if sol_obj else "")
        or ""
    ).strip()

    # If inlineVocab has text and prose is empty, format inlineVocab cleanly too
    if inline_vocab and not sol_exp:
        parts = []
        for iv in inline_vocab:
            if isinstance(iv, dict):
                parts.append(str(iv.get("rawText") or iv.get("raw") or f"{iv.get('word','')} – {iv.get('meaning','')}").strip())
            else:
                parts.append(str(iv).strip())
        sol_exp = " | ".join([p for p in parts if p])

    pdf_page = parse_pdf_page(q.get("pdfPage"))
    sol_pdf_page = parse_pdf_page(q.get("solutionPdfPage")) or pdf_page
    direction = str(q.get("direction") or q.get("sectionDirection") or "").strip()

    return {
        "uniqueKey": ukey,
        "originalNumber": orig_num,
        "pdfPage": pdf_page,
        "bookPage": str(q.get("bookPage") or "").strip(),
        "solutionPdfPage": sol_pdf_page,
        "direction": direction,
        "questionText": str(q.get("questionText") or q.get("stem") or "").strip(),
        "targetWord": str(q.get("targetWord") or "").strip(),
        "questionType": str(q.get("questionType") or "vocabulary").strip(),
        "options": opts,
        "originalBookAnswer": str(q.get("originalBookAnswer") or "").strip().upper(),
        "editorialNote": str(q.get("editorialNote") or "").strip(),
        "solutionTable": sol_table,
        "inlineVocab": inline_vocab or [],
        "solutionExplanation": sol_exp,
        "examHeading": fallback_exam.get("originalHeading", ""),
    }


def merge_part2():
    divider_page = None
    exams = []
    q_continuations = {}

    for fname in P2_BATCHES:
        fpath = os.path.join(RAW_DIR, fname)
        if not os.path.exists(fpath):
            raise FileNotFoundError(f"Missing Part 2 batch file: {fpath}")
        data = load_json(fpath)
        if data.get("dividerPage") and not divider_page:
            divider_page = data["dividerPage"]
        if data.get("continuations"):
            q_continuations.update(data["continuations"])

        for ex in data.get("exams", []):
            cont = str(ex.get("continuationOfExam") or "").strip()
            norm_qs = [normalize_question(q, ex) for q in ex.get("questions", [])]
            ex_pdf_pages = []
            for p in ex.get("pdfPages") or []:
                pn = parse_pdf_page(p)
                if pn and pn not in ex_pdf_pages:
                    ex_pdf_pages.append(pn)
            for q in norm_qs:
                if q["pdfPage"] and q["pdfPage"] not in ex_pdf_pages:
                    ex_pdf_pages.append(q["pdfPage"])
            ex_book_pages = parse_book_pages(ex.get("bookPages"))
            for q in norm_qs:
                if q["bookPage"] and q["bookPage"] not in ex_book_pages:
                    ex_book_pages.append(q["bookPage"])

            if cont:
                target_ex = None
                for prev in reversed(exams):
                    if (
                        prev["originalHeading"] == cont
                        or cont in prev["originalHeading"]
                        or prev["originalHeading"] in cont
                    ):
                        target_ex = prev
                        break
                if not target_ex:
                    raise ValueError(f"Could not find continuation target '{cont}' in previous exams for {fname}")
                for p in ex_pdf_pages:
                    if p not in target_ex["pdfPages"]:
                        target_ex["pdfPages"].append(p)
                for bp in ex_book_pages:
                    if bp not in target_ex["bookPages"]:
                        target_ex["bookPages"].append(bp)
                target_ex["questions"].extend(norm_qs)
            else:
                org = str(ex.get("organization") or "").strip()
                heading = str(ex.get("originalHeading") or "").strip()
                exams.append({
                    "examIndex": str(ex.get("examIndex") or f"2.{len(exams) + 1}"),
                    "originalHeading": heading,
                    "normalizedExamName": str(ex.get("normalizedExamName") or "").strip(),
                    "organization": org,
                    "position": str(ex.get("position") or "").strip(),
                    "year": ex.get("year"),
                    "bankType": infer_bank_type(org, heading, ex.get("bankType")),
                    "pdfPages": ex_pdf_pages,
                    "bookPages": ex_book_pages,
                    "questions": norm_qs,
                })

    all_questions = []
    for ex in exams:
        for q in ex["questions"]:
            if q["uniqueKey"] == "b1-q059" and "q059_solutionTable" in q_continuations:
                q["solutionTable"].extend(q_continuations["q059_solutionTable"])
                q["solutionPdfPage"] = parse_pdf_page(q_continuations.get("q059_solutionPdfPage")) or 34
            all_questions.append(q)

    return divider_page, exams, all_questions


def main():
    cover, page_notes, sections = merge_part1()
    divider_page, exams, all_questions = merge_part2()

    total_bullets = sum(len(s["bullets"]) for s in sections)
    total_entries = sum(len(b["entries"]) for s in sections for b in s["bullets"])
    empty_entries = sum(1 for s in sections for b in s["bullets"] for e in b["entries"] if not e["word"])

    p1_pages = sorted({b["pdfPage"] for s in sections for b in s["bullets"] if b.get("pdfPage")})
    missing_p1_pages = [p for p in range(2, 28) if p not in p1_pages]

    p2_pages = sorted({q["pdfPage"] for q in all_questions if q.get("pdfPage")} | {28})
    missing_p2_pages = [p for p in range(28, 60) if p not in p2_pages]

    num_counts = Counter(int(re.sub(r"\D", "", q["originalNumber"])) for q in all_questions)
    missing_q_nums = [n for n in range(1, 369) if num_counts[n] == 0]
    dups = {n: c for n, c in num_counts.items() if c > 1}
    ukeys = [q["uniqueKey"] for q in all_questions]
    dup_ukeys = [k for k, c in Counter(ukeys).items() if c > 1]
    missing_ans = [q["uniqueKey"] for q in all_questions if not q["originalBookAnswer"]]
    missing_opts = [q["uniqueKey"] for q in all_questions if len(q["options"]) < 2]

    print("=== PART 1 VERIFICATION ===")
    print(f"Sections count: {len(sections)} (expected 184)")
    print(f"Bullets count: {total_bullets}")
    print(f"Split entries count: {total_entries}")
    print(f"Empty word entries: {empty_entries}")
    print(f"Missing Part 1 PDF pages (2..27): {missing_p1_pages}")

    print("\n=== PART 2 VERIFICATION ===")
    print(f"Exams count: {len(exams)} (expected 47)")
    print(f"Questions count: {len(all_questions)} (expected 370)")
    print(f"Missing Q numbers (1..368): {missing_q_nums}")
    print(f"Duplicate Q numbers: {dups}")
    print(f"Duplicate uniqueKeys: {dup_ukeys}")
    print(f"Missing answers: {missing_ans}")
    print(f"Missing options: {missing_opts}")
    print(f"Missing Part 2 PDF pages (28..59): {missing_p2_pages}")

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    merged = {
        "bookId": "book-1-bank-vocab-recent",
        "title": (cover or {}).get("title") or "Bank Vocabulary",
        "subtitle": (cover or {}).get("subtitle") or "Question Word List & Vocabulary Questions Solutions",
        "publisher": "Recent Publication",
        "collectedFromUrl": (cover or {}).get("collectedFromUrl")
        or "https://learninghomebd.blogspot.com/2018/07/combined-5-bank-exams-question-solution.html?m=1",
        "footerNote": (cover or {}).get("footerNote") or "www.boimate.com",
        "totalPdfPages": 59,
        "dividerPage": divider_page or {"pdfPage": 28, "bookPage": "52", "title": "Vocabulary Questions & Solutions"},
        "pageNotes": page_notes,
        "part1Sections": sections,
        "part2Exams": exams,
        "stats": {
            "part1SectionsCount": len(sections),
            "part1BulletsCount": total_bullets,
            "part1EntriesCount": total_entries,
            "part2ExamsCount": len(exams),
            "part2QuestionsCount": len(all_questions),
        },
    }

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)
    print(f"\nSaved merged Book 1 JSON to {OUT_PATH}")

    assert len(sections) == 184, f"Expected 184 Part 1 sections, got {len(sections)}"
    assert len(exams) == 47, f"Expected 47 Part 2 exams, got {len(exams)}"
    assert len(all_questions) == 370, f"Expected 370 Part 2 questions, got {len(all_questions)}"
    assert not missing_p1_pages, f"Missing Part 1 PDF pages: {missing_p1_pages}"
    assert not missing_p2_pages, f"Missing Part 2 PDF pages: {missing_p2_pages}"
    assert not missing_q_nums, f"Missing Part 2 Q numbers: {missing_q_nums}"
    assert not dup_ukeys, f"Duplicate uniqueKeys: {dup_ukeys}"
    assert not missing_ans, f"Missing answers: {missing_ans}"
    assert not missing_opts, f"Missing options: {missing_opts}"
    assert empty_entries == 0, f"Found {empty_entries} empty entries"
    print("ALL ZERO-OMISSION VERIFICATION CHECKS PASSED!")


if __name__ == "__main__":
    main()

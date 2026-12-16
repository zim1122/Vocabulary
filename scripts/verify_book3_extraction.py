import json
import os

ROOT = r"d:\4_1\bd-vocab-platform"
RAW_FILES = [
    os.path.join(ROOT, "data", "raw", f"book3_{s}.json")
    for s in ["a", "b", "c", "d", "e", "f"]
]
OUT_PATH = os.path.join(ROOT, "data", "interim", "book3_merged.json")


def unique_extend(target, items):
    for x in items:
        if x not in target:
            target.append(x)


def normalize_book_page(bp):
    return str(bp or "").strip()


def main():
    batches = []
    for path in RAW_FILES:
        if not os.path.exists(path):
            raise FileNotFoundError(f"Missing batch file: {path}")
        with open(path, encoding="utf-8") as f:
            batches.append(json.load(f))

    merged_exams = []
    continuations = []

    for b in batches:
        if b.get("leadingSolutionContinuation"):
            continuations.append(b["leadingSolutionContinuation"])

        for ex in b.get("exams", []):
            heading = str(ex.get("originalHeading", "")).strip()
            is_cont = bool(ex.get("continuationOfExam")) or heading.endswith("(cont.)")
            if is_cont and merged_exams:
                prev = merged_exams[-1]
                unique_extend(prev["pdfPages"], ex.get("pdfPages", []))
                unique_extend(
                    prev["bookPages"],
                    [normalize_book_page(p) for p in ex.get("bookPages", []) if normalize_book_page(p)],
                )
                prev["questions"].extend(ex.get("questions", []))
            else:
                merged_exams.append({
                    "examIndex": "",
                    "originalHeading": heading,
                    "normalizedExamName": ex.get("normalizedExamName") or heading,
                    "organization": ex.get("organization") or heading,
                    "position": ex.get("position") or "",
                    "year": ex.get("year"),
                    "bankType": ex.get("bankType") or "private_bank",
                    "pdfPages": list(ex.get("pdfPages", [])),
                    "bookPages": [
                        normalize_book_page(p)
                        for p in ex.get("bookPages", [])
                        if normalize_book_page(p)
                    ],
                    "questions": list(ex.get("questions", [])),
                })

    q_by_orig = {}
    all_questions = []
    seen_keys = set()

    for idx, ex in enumerate(merged_exams, start=1):
        ex["examIndex"] = f"b3.{idx}"
        for q in ex["questions"]:
            uk = str(q.get("uniqueKey") or "").strip()
            if not uk:
                raise AssertionError(f"Empty uniqueKey in exam {ex['originalHeading']}: {q}")
            if uk in seen_keys:
                raise AssertionError(f"Duplicate uniqueKey detected: {uk}")
            seen_keys.add(uk)
            q_by_orig.setdefault(str(q.get("originalNumber", "")).strip(), []).append(q)
            all_questions.append(q)

    # Attach leadingSolutionContinuation blocks onto their parent question
    for cont in continuations:
        for_num = str(cont.get("forOriginalNumber", "")).strip()
        targets = q_by_orig.get(for_num, [])
        if not targets:
            raise AssertionError(f"Could not match leadingSolutionContinuation for Q.{for_num}")
        q = targets[-1]
        existing_words = {
            (r.get("word", "").strip().lower(), r.get("meaning", "").strip())
            for r in q.get("solutionTable", [])
        }
        for row in cont.get("solutionTable", []):
            key = (row.get("word", "").strip().lower(), row.get("meaning", "").strip())
            if key not in existing_words:
                q.setdefault("solutionTable", []).append(row)
                existing_words.add(key)
        cont_expl = (cont.get("solutionExplanation") or "").strip()
        if cont_expl and cont_expl not in (q.get("solutionExplanation") or ""):
            q["solutionExplanation"] = (
                f"{q.get('solutionExplanation', '').strip()}\n{cont_expl}".strip()
            )
        if cont.get("pdfPage"):
            q["solutionPdfPage"] = cont["pdfPage"]
        cont_note = (cont.get("editorialNote") or "").strip()
        if cont_note and cont_note not in (q.get("editorialNote") or ""):
            q["editorialNote"] = f"{q.get('editorialNote', '').strip()} {cont_note}".strip()

    # Validate zero-omission coverage checks
    covered_pdf_pages = set()
    covered_book_pages = set()
    special_items = 0
    mcqs = 0
    bad_prompts = []
    bad_options = []

    for ex in merged_exams:
        for p in ex["pdfPages"]:
            covered_pdf_pages.add(int(p))
        for bp in ex["bookPages"]:
            covered_book_pages.add(str(bp))
        for q in ex["questions"]:
            covered_pdf_pages.add(int(q["pdfPage"]))
            if q.get("solutionPdfPage"):
                covered_pdf_pages.add(int(q["solutionPdfPage"]))
            if q.get("bookPage"):
                covered_book_pages.add(str(q["bookPage"]).strip())
            if not str(q.get("questionText") or "").strip():
                bad_prompts.append(q["uniqueKey"])
            if q.get("questionType") in ("written_sentence_making", "cross_reference_note"):
                special_items += 1
            else:
                mcqs += 1
                if len(q.get("options") or []) < 2:
                    bad_options.append((q["uniqueKey"], q.get("questionType"), len(q.get("options") or [])))

    missing_pdf = [p for p in range(1, 60) if p not in covered_pdf_pages]
    missing_book = [str(p) for p in range(182, 300) if str(p) not in covered_book_pages]

    merged_doc = {
        "bookId": "book-3-bank-vocab-recent",
        "title": "Bank Vocabulary — Part 3: Questions & Solutions (Q.1008–Q.1589)",
        "subtitle": "Vocabulary Questions & Solutions (Printed pp. 182–299)",
        "publisher": "Recent Publication",
        "collectedFromUrl": "https://learninghomebd.blogspot.com/2018/07/combined-5-bank-exams-question-solution.html?m=1",
        "footerSource": "আরও পিডিএফ বই ডাউনলোড করুন www.boimate.com",
        "totalPdfPages": 59,
        "totalPrintedPages": 118,
        "examsCount": len(merged_exams),
        "totalQuestions": len(all_questions),
        "mcqCount": mcqs,
        "specialItemsCount": special_items,
        "exams": merged_exams,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(merged_doc, f, ensure_ascii=False, indent=2)

    print("=== PDF #3 MERGE & ZERO-OMISSION VERIFICATION ===")
    print(f"Exams (merged continuous sections): {len(merged_exams)}")
    print(f"Total items extracted: {len(all_questions)} (MCQs: {mcqs}, Cross-Ref/Special: {special_items})")
    print(f"PDF pages covered: {len(covered_pdf_pages)}/59 (missing: {missing_pdf})")
    print(f"Printed book pages (182..299) covered: {len([p for p in range(182,300) if str(p) in covered_book_pages])}/118 (missing: {missing_book})")
    print(f"Continuations merged: {len(continuations)}")
    print(f"Empty prompts: {len(bad_prompts)} | Bad non-special options: {bad_options}")

    if missing_pdf or missing_book or bad_prompts or bad_options:
        raise SystemExit(1)
    print("ALL PDF #3 ZERO-OMISSION VERIFICATION CHECKS PASSED!")


if __name__ == "__main__":
    main()

import assert from "node:assert/strict";

const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:3099";

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      ...(opts.headers || {}),
    },
  });
  return res;
}

async function reqJson(path, opts = {}) {
  const res = await req(path, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Expected JSON from ${path} (HTTP ${res.status}), got: ${text.slice(0, 150)}`);
  }
  return { res, json };
}

function extractCookie(res) {
  const raw = res.headers.get("set-cookie");
  if (!raw) return "";
  return raw.split(";")[0];
}

async function run() {
  console.log("=== BD VOCAB PLATFORM E2E VERIFICATION ===");

  // 1. All 15 App Router pages return HTTP 200
  const pageRoutes = [
    "/",
    "/books",
    "/chapters/ch-01",
    "/vocab/b1-w0001",
    "/learn/ch-01-b01",
    "/exam/ch-01-b01",
    "/book-questions",
    "/pyqs",
    "/additional-vocab",
    "/search",
    "/revision",
    "/audit",
    "/admin",
    "/login",
    "/register",
  ];
  for (const r of pageRoutes) {
    const res = await req(r);
    assert.equal(res.status, 200, `Route ${r} expected 200, got ${res.status}`);
    const html = await res.text();
    assert.ok(html.length > 500, `Route ${r} returned unexpectedly small body`);
  }
  console.log(`[PASS] All ${pageRoutes.length}/15 App Router pages returned HTTP 200`);

  // 2. Auth: Demo Learner login & /api/auth/me
  const learnerLogin = await reqJson("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "learner@bdvocab.app", password: "learner123" }),
  });
  assert.equal(learnerLogin.res.status, 200, "Demo learner login failed");
  const learnerCookie = extractCookie(learnerLogin.res);
  assert.ok(learnerCookie, "Learner cookie missing");

  const meLearner = await reqJson("/api/auth/me", { headers: { Cookie: learnerCookie } });
  assert.equal(meLearner.json?.user?.role, "learner");
  console.log("[PASS] Demo Learner auth & session verification");

  // 3. Auth: Register fresh user & verify /api/auth/me
  const regEmail = `e2e_${Date.now()}@bdvocab.app`;
  const regRes = await reqJson("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "E2E Candidate", email: regEmail, password: "password123" }),
  });
  assert.equal(regRes.res.status, 201, "User registration failed");
  const regCookie = extractCookie(regRes.res);
  const meReg = await reqJson("/api/auth/me", { headers: { Cookie: regCookie } });
  assert.equal(meReg.json?.user?.email, regEmail);
  console.log("[PASS] Fresh user registration & JWT session verification");

  // 4. 20-word batch loading
  const batchRes = await reqJson("/api/batches/ch-01-b01", { headers: { Cookie: regCookie } });
  assert.equal(batchRes.res.status, 200);
  assert.equal(batchRes.json.words.length, 20, "Batch ch-01-b01 should have exactly 20 words");
  console.log("[PASS] 20-word batch ch-01-b01 loaded (20/20 words)");

  // 5. Mandatory 10-mark exam generation x2 (difficulty 3/5/2 & randomization check)
  const gen1 = await reqJson("/api/exams/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: regCookie },
    body: JSON.stringify({ batchId: "ch-01-b01" }),
  });
  const gen2 = await reqJson("/api/exams/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: regCookie },
    body: JSON.stringify({ batchId: "ch-01-b01" }),
  });
  assert.equal(gen1.res.status, 200);
  assert.equal(gen1.json.questions.length, 10, "Exam must have exactly 10 questions");
  const diffCounts = gen1.json.questions.reduce((acc, q) => {
    acc[q.difficulty] = (acc[q.difficulty] || 0) + 1;
    return acc;
  }, {});
  assert.equal(diffCounts.easy, 3, `Expected 3 easy questions, got ${diffCounts.easy}`);
  assert.equal(diffCounts.medium, 5, `Expected 5 medium questions, got ${diffCounts.medium}`);
  assert.equal(diffCounts.hard, 2, `Expected 2 hard questions, got ${diffCounts.hard}`);

  const seq1 = gen1.json.questions.map((q) => `${q.vocabContentId}:${q.questionType}`).join("|");
  const seq2 = gen2.json.questions.map((q) => `${q.vocabContentId}:${q.questionType}`).join("|");
  assert.notEqual(seq1, seq2, "Two exam generations should randomize questions/order");
  console.log("[PASS] Mandatory 10-mark exam generation verified (3 Easy, 5 Medium, 2 Hard, randomized)");

  // 6. Mandatory Pass Gate + Automatic Evaluation + SM-2 Mistake Queueing
  const q10 = gen1.json.questions;
  const failAnswers = {};
  q10.forEach((q, idx) => {
    if (idx < 4) {
      failAnswers[q.qid] = q.correctAnswer;
    } else {
      const wrong = q.options.find((o) => o.key !== q.correctAnswer)?.key || "D";
      failAnswers[q.qid] = wrong;
    }
  });
  const subFail = await reqJson("/api/exams/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: regCookie },
    body: JSON.stringify({
      batchId: "ch-01-b01",
      questionsSnapshot: q10,
      answers: failAnswers,
      timeTakenSeconds: 42,
    }),
  });
  assert.equal(subFail.res.status, 200);
  assert.equal(subFail.json.attempt.obtainedMarks, 4);
  assert.equal(subFail.json.attempt.passed, false, "Score 4/10 must NOT mark batch passed");
  assert.ok(subFail.json.attempt.missedWordIds.length >= 1, "Missed words must be tracked");

  // Confirm missed words auto-queued into SM-2 incorrectAnswers
  const revAfterFail = await reqJson("/api/revision", { headers: { Cookie: regCookie } });
  assert.ok(revAfterFail.json.incorrectAnswers.length >= 1, "Missed exam words must enter SM-2 queue");

  // Retake & pass with 8/10
  const passAnswers = {};
  q10.forEach((q, idx) => {
    passAnswers[q.qid] =
      idx < 8 ? q.correctAnswer : q.options.find((o) => o.key !== q.correctAnswer)?.key || "D";
  });
  const subPass = await reqJson("/api/exams/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: regCookie },
    body: JSON.stringify({
      batchId: "ch-01-b01",
      questionsSnapshot: q10,
      answers: passAnswers,
      timeTakenSeconds: 55,
    }),
  });
  assert.equal(subPass.res.status, 200);
  assert.equal(subPass.json.attempt.obtainedMarks, 8);
  assert.equal(subPass.json.attempt.accuracyPercent, 80);
  assert.equal(subPass.json.attempt.passed, true, "Score 8/10 should pass mandatory exam gate");
  console.log("[PASS] Mandatory pass gate, automatic grading, retake & SM-2 queueing verified");

  // 7. Book Questions, Additional Vocab, PYQs & Search Filters
  const bq = await reqJson("/api/book-questions?page=1&limit=20");
  assert.equal(bq.json.pagination.total, 370, "All 370 Part 2 MCQs must be served");

  const addVoc = await reqJson("/api/additional-vocab?page=1&limit=50");
  assert.equal(addVoc.json.chapter.chapterId, "ch-additional-exam");
  assert.equal(addVoc.json.pagination.total, 46, "All 46 isolated Additional Exam words must be served");

  const pyqVer = await reqJson("/api/pyqs?verificationStatus=verified&onlyRecent=true");
  assert.ok(pyqVer.json.items.length >= 10, "Recent 2020-2026 verified PYQs must be present");

  const srch = await reqJson("/api/search?q=Prodigal&filter=has_synonyms");
  assert.ok(srch.json.vocabResults.length >= 1, "Search for Prodigal should return matches");

  // Bookmark & SM-2 review action
  const bm = await reqJson("/api/bookmarks", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: regCookie },
    body: JSON.stringify({ vocabContentId: "b1-w0001", action: "toggle" }),
  });
  assert.equal(bm.json.bookmarked, true);
  const sm2 = await reqJson("/api/revision", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: regCookie },
    body: JSON.stringify({ vocabContentId: "b1-w0001", quality: 5, source: "flashcard" }),
  });
  assert.ok(sm2.json.record.intervalDays >= 1);

  const dash = await reqJson("/api/dashboard", { headers: { Cookie: regCookie } });
  assert.equal(dash.res.status, 200);
  assert.ok(dash.json.kpis.totalBookWords === 2478);

  const auditRes = await reqJson("/api/audit");
  assert.equal(auditRes.json.summary.completionPercentage, 100);
  assert.equal(auditRes.json.summary.totalPdfPages, 59);
  assert.equal(auditRes.json.summary.missingEntries, 0);
  assert.equal(auditRes.json.summary.missingQuestions, 0);
  console.log("[PASS] Book Q&A (370), Additional Vocab (46), PYQs, Search, Bookmarks, SM-2, Dashboard & 100% Audit verified");

  // 8. Admin Security & Operations
  const unauthAdmin = await reqJson("/api/admin/vocab?q=test", {
    headers: { Cookie: learnerCookie },
  });
  assert.equal(unauthAdmin.res.status, 403, "Learner role must be blocked from Admin endpoints");

  const adminLogin = await reqJson("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@bdvocab.app", password: "admin123" }),
  });
  assert.equal(adminLogin.res.status, 200);
  const adminCookie = extractCookie(adminLogin.res);

  const dups = await reqJson("/api/admin/vocab?duplicates=true", {
    headers: { Cookie: adminCookie },
  });
  assert.ok(dups.json.totalGroups > 0, "Admin duplicate reviewer should report preserved duplicate groups");

  const origVocab = await reqJson("/api/vocab/b1-w0001");
  const origUsage = origVocab.json.entry.enrichment.commonUsage;
  const patchRes = await reqJson("/api/admin/vocab", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      contentId: "b1-w0001",
      enrichment: {
        ...origVocab.json.entry.enrichment,
        commonUsage: `${origUsage} [E2E Verified]`,
      },
    }),
  });
  assert.equal(patchRes.res.status, 200);

  const impRes = await reqJson("/api/admin/import", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      items: [
        { headword: "Prodigal", bengaliMeaning: "অপব্যয়ী" },
        {
          headword: "PerspicaciousE2E",
          bengaliMeaning: "তীক্ষ্ণবুদ্ধিসম্পন্ন",
          englishDefinition: "Having a ready insight into and understanding of things.",
          partOfSpeech: "Adjective",
          synonyms: ["astute", "shrewd"],
          antonyms: ["obtuse"],
          exampleSentence: "A perspicacious analyst spots credit risks early.",
          exampleBengaliTranslation: "একজন তীক্ষ্ণবুদ্ধিসম্পন্ন বিশ্লেষক দ্রুত ঋণঝুঁকি শনাক্ত করেন।",
          mnemonic: "Per-spy = তীক্ষ্ণ দৃষ্টিতে দেখা।",
        },
      ],
    }),
  });
  assert.equal(impRes.res.status, 201);
  assert.equal(impRes.json.skippedDuplicates, 1, "Duplicate import must be skipped cleanly");
  assert.equal(impRes.json.inserted, 1, "New import item must be inserted");
  console.log("[PASS] Admin RBAC (403 check), duplicate reviewer, OCR/vocab edit audit & JSON bulk import verified");

  console.log("=== ALL E2E RUNTIME CHECKS PASSED ===");
}

run().catch((err) => {
  console.error("E2E VERIFICATION FAILED:", err);
  process.exit(1);
});

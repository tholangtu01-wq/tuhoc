/**
 * Tier 4: Real-World Application Scenarios (7 multi-step end-to-end journeys).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  IPAD_VIEWPORTS,
  sleep,
  assert,
  assertEqual,
  assertIncludes,
  assertMatch,
  click,
  type,
  select,
  waitForSelector,
  waitForFunction,
  reloadAndWait,
  getText,
  getValue,
  isVisible,
  openFreshPage,
  onboardUser,
  switchTab,
  checkWcagContrast,
  checkTouchTargets,
  checkNoHorizontalOverflow,
  drawCanvasPenStroke,
  drawCanvasTouchStroke,
  assertNoUncaughtErrors
} from "./assertions.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const TIER4_TESTS = [
  {
    id: "T4-01",
    area: "Scenario-1",
    name: "iPad Portrait beginner daily session with mid-lesson reload resume (768x1024)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0], // 768x1024
        onboard: { name: "Lan Anh", currentLevel: "level_0", targetLevel: "target_hsk3", avatar: "学" }
      });
      try {
        // Mid-lesson study + quiz + scroll -> reload -> resume -> finish
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, '.lesson-quiz-option[data-oidx="1"]');
        await page.eval(() => {
          const b = document.getElementById("lessonModalBody");
          b.scrollTop = 160;
          b.dispatchEvent(new Event("scroll"));
        });
        await sleep(80);
        await click(page, "#btnCancelLesson");

        await reloadAndWait(page);
        await waitForSelector(page, "#resumeLearningCard", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForSelector(page, "#roadmapLessonModal", { visible: true, timeout: 2500 });
        assert(
          await page.eval(() => document.querySelector('#lessonModalBody .lesson-quiz-option[data-oidx="1"]')?.disabled)
        );
        await click(page, "#btnFinishLesson");
        assertEqual(await getText(page, "#xpCount"), "90");

        // Navigate via Vocab char link -> Writing with Apple Pencil only -> 2 strokes -> complete
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "汉");
        await click(page, '.vocab-card .vocab-char-link[data-char="汉"]');
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));

        await click(page, "#btnTogglePencilOnly");
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.2, 0.3], [0.7, 0.3]]);
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.45, 0.2], [0.45, 0.7]]);
        await click(page, "#btnCompleteWriting");
        assertEqual(await getText(page, "#xpCount"), "110");

        await checkNoHorizontalOverflow(page);
        await checkTouchTargets(page, [".tab-btn", ".btn", ".ink-swatch", ".btn-pen-type"]);

        await reloadAndWait(page);
        assertEqual(await getText(page, "#xpCount"), "110");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T4-02",
    area: "Scenario-2",
    name: "Academic researcher HSK 6 / IMRaD preparation in Dark Mode (1366x1024)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[5], // 1366x1024
        onboard: { name: "Tien Si Minh", currentLevel: "level_hsk5", targetLevel: "target_academic", avatar: "墨" }
      });
      try {
        await click(page, "#btnToggleTheme");
        await switchTab(page, "tabVocab");
        await click(page, '.level-pill-btn[data-level="academic"]');
        await select(page, "#categoryFilterSelect", "Phương pháp nghiên cứu");

        // Bookmark first two filtered academic cards
        const firstTwoIds = await page.eval(() =>
          Array.from(document.querySelectorAll("#vocabGrid .vocab-card")).slice(0, 2).map((c) => c.getAttribute("data-id"))
        );
        assertEqual(firstTwoIds.length, 2);
        for (const id of firstTwoIds) {
          await click(page, `#vocabGrid .btn-toggle-notebook[data-id="${id}"]`);
        }
        assertEqual(await getText(page, "#countPillNotebook"), "2");
        await click(page, '.study-mode-btn[data-mode="hide-pinyin"]');

        // Review 3 SRS cards in orthography mode using keyboard
        await switchTab(page, "tabSRS");
        await click(page, '.subbar-btn[data-srs-mode="orthography"]');
        for (let i = 0; i < 3; i++) {
          await page.pressKey("Space");
          await page.pressKey(i % 2 === 0 ? "3" : "4");
        }

        // Complete Stage 7 IMRaD exam and verify dark-mode certificate contrast
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage7"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s7-q1", "s7-q2", "s7-q3", "s7-q4", "s7-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        for (const idx of [0, 2, 1, 3, 4]) {
          await click(page, `.reorder-pool[data-qid="s7-q6"] .btn-reorder-item[data-idx="${idx}"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        await sleep(450);

        assertEqual(await getText(page, "#certExamScore"), "100% (6/6 Câu)");
        await checkWcagContrast(page, { rootSelector: "#examResultView" });
        await checkNoHorizontalOverflow(page);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T4-03",
    area: "Scenario-3",
    name: "Khai Thu calligraphy deep practice on iPad Air Landscape (1180x820)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[3], // 1180x820
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await select(page, "#selectWritingLevel", "HSK 4");
        await type(page, "#inputSearchWritingChar", "nghiên");
        await click(page, '#charSelectorList .char-btn[data-char="研"]');

        await click(page, '.btn-pen-type[data-pen="fountain"]');
        await click(page, '.ink-swatch[data-ink="#1d4ed8"]');
        await select(page, "#selectWritingFont", "brush");
        await click(page, "#btnToggleGrid"); // tian
        await click(page, "#btnToggleGrid"); // hui

        // Draw 3 pen strokes and verify immediate touch palm rejection (<300ms)
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.2, 0.3], [0.5, 0.3]]);
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.35, 0.25], [0.25, 0.7]]);
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.6, 0.25], [0.6, 0.75]]);
        await drawCanvasTouchStroke(page, "#hanziCanvas", [[0.1, 0.1], [0.9, 0.9]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 3 / 9");

        await click(page, "#btnCompleteWriting");

        await type(page, "#inputSearchWritingChar", "");
        await click(page, '#charSelectorList .char-btn[data-char="究"]');
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.3, 0.3], [0.7, 0.3]]);
        await click(page, "#btnCompleteWriting");
        assertEqual(
          await page.eval(() => document.querySelectorAll("#writingPracticeHistory .writing-history-item").length),
          2
        );

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 究");
        assertEqual(
          await page.eval(() => document.querySelectorAll("#writingPracticeHistory .writing-history-item").length),
          2
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T4-04",
    area: "Scenario-4",
    name: "Classroom teacher end-of-week audit, sync import & CSV export (1280x800)",
    async run(ctx) {
      const dlDir = path.join(__dirname, `.tmp_t4_dl_${Date.now()}`);
      fs.mkdirSync(dlDir, { recursive: true });
      const page = await openFreshPage(ctx, {
        onboard: { name: "Student 1", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "学" }
      });
      try {
        await page.browser.send("Browser.setDownloadBehavior", {
          behavior: "allow",
          downloadPath: dlDir,
          browserContextId: page.browserContextId
        });

        // Student 1 completes Stage 1 exam
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s1-q1", "s1-q2", "s1-q3", "s1-q4", "s1-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });

        // Student 2 joins & reviews SRS
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await click(page, "#btnAddNewUserFromModal");
        await onboardUser(page, { name: "Student 2", currentLevel: "level_hsk1", targetLevel: "target_academic", avatar: "文" });
        await switchTab(page, "tabSRS");
        await click(page, '.btn-srs-good[data-rating="2"]');

        // Teacher unlocks, changes PIN, imports external student, filters & inspects detail, exports CSV
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        page.queueDialogResponses([
          { accept: true, promptText: "8888" },
          { accept: true, promptText: "2026" }
        ]);
        await click(page, "#btnTeacherChangePin");
        await sleep(60);

        const extPayload = {
          app: "tiengtrungdema",
          type: "student_progress_sync",
          v: "3.4",
          timestamp: new Date().toISOString(),
          student: {
            id: "ext_s3",
            name: "Student 3 External",
            avatar: "茶",
            currentLevel: "level_hsk2",
            targetLevel: "target_hsk4",
            xp: 280,
            streak: 3,
            createdAt: "2026-12-01",
            lastActiveDate: "2026-12-03",
            roadmap: { stage1: { name: "Chặng 1", unlocked: true, passedTest: true, progress: 100 } },
            examHistory: [],
            activityLogs: []
          }
        };
        const extCode = "TTDM-SYNC-" + Buffer.from(JSON.stringify(extPayload), "utf8").toString("base64");
        page.queueDialogResponse({ accept: true, promptText: extCode });
        await click(page, "#btnTeacherImportCode");
        await waitForFunction(page, () => document.querySelectorAll("#teacherStudentsTableBody tr").length === 3);

        await click(page, "#teacherStudentsTableBody .btn-teacher-view-detail");
        await waitForSelector(page, "#teacherStudentDetailModal", { visible: true });
        assertIncludes(await getText(page, "#detailStudentExamList"), "5/5");
        await click(page, "#btnCloseStudentDetailModal");

        await click(page, "#btnTeacherExportCSV");
        let csvFile = null;
        const start = Date.now();
        while (Date.now() - start < 3000) {
          const files = fs.readdirSync(dlDir).filter((f) => f.endsWith(".csv"));
          if (files.length > 0) {
            csvFile = path.join(dlDir, files[0]);
            break;
          }
          await sleep(50);
        }
        assert(Boolean(csvFile), "Teacher CSV export file missing");
        const csv = fs.readFileSync(csvFile, "utf8");
        assert(csv.startsWith("\uFEFF"));
        assertIncludes(csv, "Student 1");
        assertIncludes(csv, "Student 3 External");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
        try {
          fs.rmSync(dlDir, { recursive: true, force: true });
        } catch {}
      }
    }
  },
  {
    id: "T4-05",
    area: "Scenario-5",
    name: "Tone perception & speech speed training session with reload continuity (820x1180)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[2], // 820x1180
        onboard: true
      });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.btn-speed-toggle[data-rate="0.75"]');
        await click(page, "#btnNextSpeechTarget");
        await click(page, "#btnNextSpeechTarget");
        await click(page, "#btnNextSpeechTarget");

        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        for (let i = 0; i < 3; i++) {
          if (i > 0) await click(page, "#btnNextToneDrill");
          await click(page, `#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="${i % 4}"]`);
        }
        assertMatch(await getText(page, "#toneDrillScoreBadge"), /\/ 3$/);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabSpeech")?.classList.contains("active"));
        assert(await isVisible(page, "#speechToneDrillPanel"));

        await click(page, "#btnNextToneDrill");
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="0"]');
        assertMatch(await getText(page, "#toneDrillScoreBadge"), /\/ 4$/);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T4-06",
    area: "Scenario-6",
    name: "Multi-student shared classroom iPad isolation & resume (1024x768)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[1], // 1024x768
        onboard: { name: "Classroom A", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "学" }
      });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");
        await waitForFunction(
          page,
          () => getComputedStyle(document.getElementById("roadmapLessonModal")).display === "none",
          [],
          { timeout: 2000 }
        );

        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        await click(page, '.option-btn[data-qid="s1-q1"][data-opt="0"]');
        await click(page, '.option-btn[data-qid="s1-q2"][data-opt="0"]');
        await sleep(80);

        // Student B joins
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await click(page, "#btnAddNewUserFromModal");
        await onboardUser(page, { name: "Classroom B", currentLevel: "level_hsk2", targetLevel: "target_hsk4", avatar: "文" });

        await switchTab(page, "tabVocab");
        await click(page, '.level-pill-btn[data-level="hsk3"]');
        await click(page, '#vocabGrid .vocab-card:nth-child(1) .btn-toggle-notebook');
        await click(page, '#vocabGrid .vocab-card:nth-child(2) .btn-toggle-notebook');
        await switchTab(page, "tabSRS");
        await click(page, '.subbar-btn[data-srs-mode="orthography"]');
        await sleep(80);

        await reloadAndWait(page);
        assertEqual(await getText(page, "#topbarUserName"), "Classroom B");
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabSRS")?.classList.contains("active"));
        assert(await page.eval(() => document.querySelector('.subbar-btn[data-srs-mode="orthography"]')?.classList.contains("active")));

        // Switch back to Classroom A and resume active exam draft
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await page.eval(() => {
          Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"))
            .find((c) => c.textContent.includes("Classroom A"))?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "Classroom A");
        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForSelector(page, "#examActiveView", { visible: true, timeout: 2500 });
        assert(
          await page.eval(() => document.querySelector('.option-btn[data-qid="s1-q1"][data-opt="0"]')?.classList.contains("selected"))
        );
        assert(
          await page.eval(() => document.querySelector('.option-btn[data-qid="s1-q2"][data-opt="0"]')?.classList.contains("selected"))
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T4-07",
    area: "Scenario-7",
    name: "Offline PWA resilience journey with all external CDNs blocked",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        blockedUrls: [
          "*fonts.googleapis.com*",
          "*fonts.gstatic.com*",
          "*cdn.jsdelivr.net*",
          "*dict.youdao.com*",
          "*translate.google.com*"
        ],
        onboard: { name: "Offline Learner", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "书" }
      });
      try {
        // Roadmap lesson
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");

        // Dictionary search
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "研究");
        assert(await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length >= 1));

        // SRS 2 reviews
        await switchTab(page, "tabSRS");
        await click(page, '.btn-srs-good[data-rating="2"]');
        await click(page, '.btn-srs-easy[data-rating="3"]');

        // Writing freehand + fallback stroke animation
        await switchTab(page, "tabWriting");
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.35], [0.7, 0.35]]);
        await click(page, "#btnAnimateStrokes");
        await sleep(250);
        await click(page, "#btnCompleteWriting");

        // Exam stage 1
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s1-q1", "s1-q2", "s1-q3", "s1-q4", "s1-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        assertEqual(await getText(page, "#certExamScore"), "100% (5/5 Câu)");

        await reloadAndWait(page);
        const xp = parseInt(await getText(page, "#xpCount"), 10);
        assert(xp >= 300, `Expected accumulated offline XP >= 300, got ${xp}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  }
];

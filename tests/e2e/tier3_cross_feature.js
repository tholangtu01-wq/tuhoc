/**
 * Tier 3: Cross-Feature Pairwise Combination Tests (14 tests).
 */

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
  checkZeroDecorativeEmojis,
  checkWcagContrast,
  checkTouchTargets,
  checkNoHorizontalOverflow,
  drawCanvasPenStroke,
  assertNoUncaughtErrors
} from "./assertions.js";

const AUDIO_CAPTURE_INIT_SCRIPT = `
  window.__capturedAudioTexts = [];
  const origSrcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
  if (origSrcDesc && origSrcDesc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, "src", {
      configurable: true,
      get() { return origSrcDesc.get.call(this); },
      set(v) {
        try {
          const u = new URL(String(v), location.href);
          if (u.searchParams.get("type") === "1") {
            const q = u.searchParams.get("audio");
            if (q) window.__capturedAudioTexts.push(q);
          }
        } catch {}
        return origSrcDesc.set.call(this, v);
      }
    });
  }
  if (window.speechSynthesis && typeof window.speechSynthesis.speak === "function") {
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utt) => {
      if (utt && utt.text) window.__capturedAudioTexts.push(utt.text);
      return origSpeak(utt);
    };
  }
`;

async function solveCurrentToneDrillCorrectly(page) {
  await sleep(100);
  await page.eval(() => { window.__capturedAudioTexts = []; });
  await click(page, "#btnPlayToneDrillAudio");
  await waitForFunction(page, () => (window.__capturedAudioTexts || []).length > 0, [], { timeout: 2000 });
  const spoken = await page.eval(() => window.__capturedAudioTexts[window.__capturedAudioTexts.length - 1]);
  const idx = await page.eval((targetHanzi) => {
    const btns = Array.from(document.querySelectorAll("#toneDrillOptionsGrid .tone-option-btn"));
    const match = btns.find((b) => b.textContent.includes(targetHanzi));
    return match ? match.getAttribute("data-tone-idx") : null;
  }, spoken);
  assert(idx !== null, `Could not match spoken "${spoken}" to any tone option`);
  await click(page, `#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="${idx}"]`);
}

export const TIER3_TESTS = [
  {
    id: "T3-01",
    area: "E3+E5",
    name: "Vocab .vocab-char-link jump to Khai Thu writing + auto-save across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.vocab-card[data-id="hsk1-001"] .vocab-char-link[data-char="习"]');
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 习");
        assertEqual(await getText(page, "#detailCharHanzi"), "习");

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 习");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-02",
    area: "E3+E6",
    name: "Vocab Luyện Đọc jumps to Speech tab with exact word",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.level-pill-btn[data-level="hsk2"]');
        const firstHsk2 = await page.eval(() => {
          const card = document.querySelector("#vocabGrid .vocab-card");
          return {
            id: card?.getAttribute("data-id"),
            hanzi: Array.from(card.querySelectorAll(".vocab-char-link")).map((s) => s.textContent).join("")
          };
        });
        await click(page, `#vocabGrid .btn-goto-speech[data-id="${firstHsk2.id}"]`);
        await waitForFunction(page, () => document.getElementById("tabSpeech")?.classList.contains("active"));
        assertEqual(await getText(page, "#speechTargetHanzi"), firstHsk2.hanzi);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-03",
    area: "E4+E5",
    name: "SRS Tập Viết Từ Này jumps to Writing tab with first Hanzi",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        const frontHanzi = await getText(page, "#fcFrontHanzi");
        await click(page, "#flashcardWrap");
        await sleep(650);
        await click(page, "#btnWriteCurrentSRSWord");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), `Chữ: ${frontHanzi.charAt(0)}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-04",
    area: "E2+E7+E8",
    name: "Full stage promotion pipeline (Lesson -> Checkpoint -> Roadmap -> Teacher Portal)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Pipeline Student", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");
        await click(page, '.btn-take-checkpoint-test[data-stage="stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s1-q1", "s1-q2", "s1-q3", "s1-q4", "s1-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        await click(page, "#btnGoToNextStage");

        const stage2Unlocked = await page.eval(() =>
          document.querySelectorAll("#roadmapStagesList .stage-card")[1]?.classList.contains("unlocked")
        );
        assertEqual(stage2Unlocked, true);

        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });
        await click(page, "#teacherStudentsTableBody .btn-teacher-view-detail");
        await waitForSelector(page, "#teacherStudentDetailModal", { visible: true });

        assertIncludes(await getText(page, "#detailStudentExamList"), "5/5");
        assertIncludes(await getText(page, "#detailStudentRoadmapList"), "Hoàn Thành");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-05",
    area: "E4+E5+E6+E2",
    name: "Cross-module Daily Goal completion grants +50 XP bonus",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        initScript: AUDIO_CAPTURE_INIT_SCRIPT,
        onboard: true
      });
      try {
        // 5 SRS reviews (+50 XP)
        await switchTab(page, "tabSRS");
        for (let i = 0; i < 5; i++) {
          await click(page, '.btn-srs-good[data-rating="2"]');
        }

        // 2 Writing completions (+40 XP)
        await switchTab(page, "tabWriting");
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.3], [0.7, 0.3]]);
        await click(page, "#btnCompleteWriting");
        await click(page, '#charSelectorList .char-btn[data-char="学"]');
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.3], [0.7, 0.3]]);
        await click(page, "#btnCompleteWriting");

        // 3 Tone drill correct answers (+45 XP + 50 XP daily bonus)
        await switchTab(page, "tabSpeech");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        for (let i = 0; i < 3; i++) {
          if (i > 0) await click(page, "#btnNextToneDrill");
          await solveCurrentToneDrillCorrectly(page);
        }

        await switchTab(page, "tabRoadmap");
        assertIncludes(await getText(page, "#dailyGoalStatusBadge"), "ĐÃ HOÀN THÀNH");
        // Initial 50 + SRS 50 + Writing 40 + Tone 45 + Bonus 50 = 235 XP
        assertEqual(await getText(page, "#xpCount"), "235");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-06",
    area: "E1+E4+E3+E11",
    name: "Profile switch isolates SRS, Notebook & Resume state across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Student One", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.btn-toggle-notebook[data-id="hsk1-001"]');
        await switchTab(page, "tabSRS");
        await click(page, '.btn-srs-good[data-rating="2"]');

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await click(page, "#btnAddNewUserFromModal");
        await onboardUser(page, { name: "Student Two", currentLevel: "level_0", targetLevel: "target_hsk2" });

        await switchTab(page, "tabVocab");
        assertEqual(await getText(page, "#countPillNotebook"), "0");
        await switchTab(page, "tabSRS");
        assertEqual(await getText(page, "#srsStatDue"), "205");
        await switchTab(page, "tabWriting");
        await click(page, '#charSelectorList .char-btn[data-char="汉"]');
        await sleep(80);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 汉");

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await page.eval(() => {
          Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"))
            .find((c) => c.textContent.includes("Student One"))?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "Student One");
        await switchTab(page, "tabVocab");
        assertEqual(await getText(page, "#countPillNotebook"), "1");
        await switchTab(page, "tabSRS");
        assertEqual(await getText(page, "#srsStatDue"), "204");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-07",
    area: "E9+E7+E5",
    name: "Dark theme WCAG AA contrast consistency across Writing canvas & Exam certificate",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnToggleTheme");
        await switchTab(page, "tabWriting");
        await checkWcagContrast(page, { rootSelector: "#tabWriting" });

        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s1-q1", "s1-q2", "s1-q3", "s1-q4", "s1-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        await sleep(450);
        await checkWcagContrast(page, { rootSelector: "#examResultView" });
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-08",
    area: "E11+E2",
    name: "Lesson resume -> complete lesson -> resume pointer updates",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, '.lesson-quiz-option[data-oidx="1"]');
        await click(page, "#btnCancelLesson");

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForSelector(page, "#roadmapLessonModal", { visible: true, timeout: 2500 });

        await click(page, "#btnFinishLesson");
        await reloadAndWait(page);
        const resumeMeta = await getText(page, "#resumeLearningMeta");
        assert(Boolean(resumeMeta), "Resume summary should reflect completed lesson");
        assert(await isVisible(page, '.btn-take-checkpoint-test[data-stage="stage1"]'));
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-09",
    area: "E8+E1",
    name: "Teacher import sync code creates switchable student profile",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        const payload = {
          app: "tiengtrungdema",
          type: "student_progress_sync",
          v: "3.4",
          timestamp: new Date().toISOString(),
          student: {
            id: "imp_hoa_1",
            name: "Le Thi Hoa",
            avatar: "雅",
            currentLevel: "level_hsk3",
            targetLevel: "target_hsk5",
            xp: 410,
            streak: 6,
            createdAt: "2026-12-01",
            lastActiveDate: "2026-12-03",
            roadmap: {
              stage1: { name: "Chặng 1", unlocked: true, passedTest: true, progress: 100 },
              stage2: { name: "Chặng 2", unlocked: true, passedTest: true, progress: 100 },
              stage3: { name: "Chặng 3", unlocked: true, passedTest: true, progress: 100 },
              stage4: { name: "Chặng 4", unlocked: true, progress: 0 }
            },
            examHistory: [],
            activityLogs: []
          }
        };
        const code = "TTDM-SYNC-" + Buffer.from(JSON.stringify(payload), "utf8").toString("base64");

        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        page.queueDialogResponse({ accept: true, promptText: code });
        await click(page, "#btnTeacherImportCode");
        await sleep(80);
        await click(page, "#btnCloseTeacherDashboardModal");

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await page.eval(() => {
          Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"))
            .find((c) => c.textContent.includes("Le Thi Hoa"))?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "Le Thi Hoa");
        assertEqual(await getText(page, "#xpCount"), "410");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-10",
    area: "E10+E5+E3",
    name: "iPad Portrait (768x1024) Vocab -> Writing -> Expand Canvas -> Draw pen stroke",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0], // 768x1024
        onboard: true
      });
      try {
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "学");
        await click(page, '.vocab-card .vocab-char-link[data-char="学"]');
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));

        await click(page, "#btnToggleExpandCanvas");
        await sleep(100);
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.2, 0.3], [0.7, 0.3]]);
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.45, 0.2], [0.45, 0.7]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 2 / 8");
        await checkNoHorizontalOverflow(page);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-11",
    area: "E1+E7",
    name: "Editing target level after passing stage exam preserves examHistory & unlocked stages",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Updater", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s1-q1", "s1-q2", "s1-q3", "s1-q4", "s1-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });

        await switchTab(page, "tabProfile");
        await click(page, "#btnEditUserProfile");
        await waitForSelector(page, "#onboardingModal", { visible: true });
        await select(page, "#inputTargetLevel", "target_hsk6");
        await click(page, '#onboardingForm button[type="submit"]');
        await waitForFunction(page, () => getComputedStyle(document.getElementById("onboardingModal")).display === "none");

        await switchTab(page, "tabProfile");
        assertIncludes(await getText(page, "#profileExamHistoryTableBody"), "100% (5/5)");
        await switchTab(page, "tabRoadmap");
        const stage2Unlocked = await page.eval(() =>
          document.querySelectorAll("#roadmapStagesList .stage-card")[1]?.classList.contains("unlocked")
        );
        assertEqual(stage2Unlocked, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-12",
    area: "E6+E11",
    name: "Switching speech mode + speed + tone drill survives tab hop & reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.btn-speed-toggle[data-rate="0.75"]');
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="0"]');
        await click(page, "#btnNextToneDrill");
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="1"]');

        await switchTab(page, "tabVocab");
        await switchTab(page, "tabSpeech");
        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabSpeech")?.classList.contains("active"));

        assertMatch(await getText(page, "#toneDrillScoreBadge"), /\/ 2$/);
        assert(
          await page.eval(() => document.querySelector('.btn-speed-toggle[data-rate="0.75"]')?.classList.contains("active"))
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-13",
    area: "E1+E11+E7",
    name: "Active exam draft isolation when switching profiles",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "User One", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        await click(page, '.option-btn[data-qid="s1-q1"][data-opt="0"]');
        await sleep(80);

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await click(page, "#btnAddNewUserFromModal");
        await onboardUser(page, { name: "User Two", currentLevel: "level_0", targetLevel: "target_hsk2" });

        await switchTab(page, "tabExam");
        assertEqual(await isVisible(page, "#examSelectView"), true, "User Two must not inherit User One exam draft");
        assertEqual(await isVisible(page, "#examActiveView"), false);

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await page.eval(() => {
          Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"))
            .find((c) => c.textContent.includes("User One"))?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "User One");
        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForSelector(page, "#examActiveView", { visible: true, timeout: 2500 });
        assert(
          await page.eval(() => document.querySelector('.option-btn[data-qid="s1-q1"][data-opt="0"]')?.classList.contains("selected"))
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T3-14",
    area: "E9+E10",
    name: "Zero-emoji & 44px touch targets hold simultaneously on iPad Landscape (1024x768 Dark)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[1], // 1024x768
        onboard: true
      });
      try {
        await click(page, "#btnToggleTheme");
        const touchSelectors = [".tab-btn", ".btn", ".level-pill-btn", ".study-mode-btn", ".btn-pen-type", ".ink-swatch", ".subbar-btn"];
        for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"]) {
          await switchTab(page, tabId);
          await checkZeroDecorativeEmojis(page);
          await checkTouchTargets(page, touchSelectors);
          await checkNoHorizontalOverflow(page);
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  }
];

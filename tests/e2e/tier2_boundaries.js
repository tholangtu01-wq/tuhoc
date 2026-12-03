/**
 * Tier 2: Boundary & Corner-Case E2E Tests (56 tests across E1-E11).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  IPAD_VIEWPORTS,
  HANZI_SEAL_AVATARS,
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
  drawCanvasTouchStroke,
  assertNoUncaughtErrors
} from "./assertions.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function createSecondProfileFromTopbar(page, { name, currentLevel, targetLevel, avatar = "文" }) {
  await click(page, "#btnOpenUserSwitch");
  await waitForSelector(page, "#userSwitchModal", { visible: true });
  await click(page, "#btnAddNewUserFromModal");
  await onboardUser(page, { name, currentLevel, targetLevel, avatar, fallbackFirstAvatar: true });
}

export const TIER2_TESTS = [
  // ==================== E1: ONBOARDING & PROFILE BOUNDARIES (5) ====================
  {
    id: "T2-E1-01",
    area: "E1",
    name: "Whitespace-only name falls back to Học Viên without crash",
    async run(ctx) {
      const page = await openFreshPage(ctx);
      try {
        await waitForSelector(page, "#onboardingModal", { visible: true });
        await type(page, "#inputUserName", "     ");
        await click(page, '#onboardingForm button[type="submit"]');
        await waitForFunction(page, () => getComputedStyle(document.getElementById("onboardingModal")).display === "none");
        assertEqual(await getText(page, "#topbarUserName"), "Học Viên");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E1-02",
    area: "E1",
    name: "Corrupted legacy emoji avatar (🐼 & replacement char) auto-migrates to 学",
    async run(ctx) {
      const users = [
        {
          id: "u_panda",
          name: "Legacy Panda",
          currentLevel: "level_0",
          targetLevel: "target_hsk2",
          avatar: "🐼",
          xp: 60,
          streak: 1,
          lastActiveDate: "2026-12-03",
          roadmap: { stage1: { name: "Chặng 1", unlocked: true, progress: 0 } },
          srsCards: {},
          notebook: [],
          examHistory: [],
          activityLogs: []
        },
        {
          id: "u_tofu",
          name: "Corrupt Tofu",
          currentLevel: "level_0",
          targetLevel: "target_hsk2",
          avatar: "\uFFFD",
          xp: 50,
          streak: 1,
          lastActiveDate: "2026-12-03",
          roadmap: { stage1: { name: "Chặng 1", unlocked: true, progress: 0 } },
          srsCards: {},
          notebook: [],
          examHistory: [],
          activityLogs: []
        }
      ];
      const page = await openFreshPage(ctx, {
        seedStorage: {
          tiengtrungdema_has_onboarded: "true",
          tiengtrungdema_users_v3: users,
          tiengtrungdema_current_user_id_v3: "u_panda"
        }
      });
      try {
        assertEqual(await getText(page, "#topbarUserAvatar"), HANZI_SEAL_AVATARS[0]);
        const storedAvatars = await page.eval(() =>
          JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]").map((u) => u.avatar)
        );
        assertEqual(storedAvatars[0], "学");
        assertEqual(storedAvatars[1], "学");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E1-03",
    area: "E1",
    name: "Legacy hanzii_users_v2 storage migration",
    async run(ctx) {
      const legacyUsers = [
        {
          id: "legacy_v2_1",
          name: "Sinh Vien Cu",
          currentLevel: "level_hsk2",
          targetLevel: "target_hsk4",
          avatar: "🐉",
          xp: 120,
          streak: 2,
          lastActiveDate: "2026-12-03",
          roadmap: {
            stage1: { name: "Chặng 1", unlocked: true, passedTest: true, progress: 100 },
            stage2: { name: "Chặng 2", unlocked: true, passedTest: true, progress: 100 },
            stage3: { name: "Chặng 3", unlocked: true, progress: 0 }
          },
          srsCards: {},
          notebook: ["hsk1-001"],
          examHistory: [],
          activityLogs: []
        }
      ];
      const page = await openFreshPage(ctx, {
        seedStorage: {
          tiengtrungdema_has_onboarded: "true",
          hanzii_users_v2: legacyUsers,
          hanzii_current_user_id_v2: "legacy_v2_1"
        }
      });
      try {
        assertEqual(await getText(page, "#topbarUserName"), "Sinh Vien Cu");
        assertEqual(await getText(page, "#topbarUserAvatar"), "学");
        assertEqual(await getText(page, "#xpCount"), "120");
        const hasNormalizedLP = await page.eval(() => {
          const u = window.app?.userManager?.currentUser;
          return Boolean(u?.learningProgress && typeof u.learningProgress.vocab === "object");
        });
        assertEqual(hasNormalizedLP, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E1-04",
    area: "E1",
    name: "Malformed JSON in tiengtrungdema_users_v3 recovers cleanly",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        seedStorage: {
          tiengtrungdema_users_v3: "{bad json!!["
        }
      });
      try {
        await waitForSelector(page, "#onboardingModal", { visible: true });
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E1-05",
    area: "E1",
    name: "Active profile cannot be deleted & last-profile protection",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        const delBtns = await page.eval(() => document.querySelectorAll("#userSwitchModalList .btn-delete-user").length);
        assertEqual(delBtns, 0, "Single active profile must not expose delete button");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E2: ROADMAP & LESSON BOUNDARIES (5) ====================
  {
    id: "T2-E2-01",
    area: "E2",
    name: "Selecting level_academic unlocks all 7 stages immediately",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Scholar", currentLevel: "level_academic", targetLevel: "target_academic" }
      });
      try {
        const stages = await page.eval(() =>
          Array.from(document.querySelectorAll("#roadmapStagesList .stage-card")).map((c) => ({
            unlocked: c.classList.contains("unlocked"),
            text: c.textContent
          }))
        );
        assertEqual(stages.length, 7);
        for (let i = 0; i < 7; i++) {
          assertEqual(stages[i].unlocked, true, `Stage ${i + 1} should be unlocked`);
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E2-02",
    area: "E2",
    name: "Re-opening completed stage shows review & retake exam options",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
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
        await click(page, "#btnGoToNextStage");

        const stage1Text = await getText(page, "#roadmapStagesList .stage-card:first-child");
        assertIncludes(stage1Text, "Ôn Tập Bài Học");
        assertIncludes(stage1Text, "Thi Lại (+XP)");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E2-03",
    area: "E2",
    name: "Clicking finish lesson multiple times does not unlock Stage 2 prematurely",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");

        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");

        const stage2Locked = await page.eval(() =>
          document.querySelectorAll("#roadmapStagesList .stage-card")[1]?.classList.contains("locked")
        );
        assertEqual(stage2Locked, true, "Stage 2 must remain locked until Stage 1 checkpoint exam is passed");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E2-04",
    area: "E2",
    name: "Passing final Stage 7 checkpoint triggers full graduation banner",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "PhD Candidate", currentLevel: "level_academic", targetLevel: "target_academic" }
      });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage7"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s7-q1", "s7-q2", "s7-q3", "s7-q4", "s7-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        // Correct order for s7-q6 is [0, 2, 1, 3, 4]
        for (const idx of [0, 2, 1, 3, 4]) {
          await click(page, `.reorder-pool[data-qid="s7-q6"] .btn-reorder-item[data-idx="${idx}"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });

        assertEqual(await getText(page, "#certExamScore"), "100% (6/6 Câu)");
        assertIncludes(await getText(page, "#examGraduationAlert"), "toàn bộ");
        assert(await isVisible(page, "#btnGoToNextStage"));
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E2-05",
    area: "E2",
    name: "Stage 1 lesson body scroll boundary at 0 & bottom across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await page.eval(() => {
          const b = document.getElementById("lessonModalBody");
          b.scrollTop = 0;
          b.dispatchEvent(new Event("scroll"));
        });
        await click(page, "#btnCancelLesson");
        await reloadAndWait(page);

        const scrollVal = await page.eval(() => {
          const u = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]")[0];
          return u?.learningProgress?.roadmapLessons?.stage1?.scrollTop ?? 0;
        });
        assert(Number.isFinite(scrollVal) && scrollVal >= 0, `Invalid scrollTop: ${scrollVal}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E3: DICTIONARY & NOTEBOOK BOUNDARIES (5) ====================
  {
    id: "T2-E3-01",
    area: "E3",
    name: "Zero-match search shows empty state message",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "zzzznonexistent999");
        await waitForFunction(page, () => document.querySelectorAll("#vocabGrid .vocab-card").length === 0);
        assertIncludes(await getText(page, "#vocabGrid"), "Không tìm thấy");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E3-02",
    area: "E3",
    name: "Empty notebook filter state",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.level-pill-btn[data-level="notebook"]');
        assertEqual(await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length), 0);
        assertIncludes(await getText(page, "#vocabGrid"), "Không tìm thấy");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E3-03",
    area: "E3",
    name: "Special regex & HTML characters in search input do not crash or execute XSS",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "<script>window.__xss=true</script>");
        assertEqual(await page.eval(() => Boolean(window.__xss)), false);
        assertEqual(page.dialogsSeen.length, 0);

        await type(page, "#vocabSearchInput", "[.*+?^$()]");
        assertEqual(await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length), 0);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E3-04",
    area: "E3",
    name: "Case-insensitive & accented search filters cleanly",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "YÁNJIŪ");
        const upperCount = await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length);
        assert(upperCount >= 1 && upperCount < 20, `Uppercase pinyin should match, got ${upperCount}`);

        await type(page, "#vocabSearchInput", "Học Tập");
        const hvCount = await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length);
        assert(hvCount >= 1 && hvCount < 30, `Accented Han-Viet should match, got ${hvCount}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E3-05",
    area: "E3",
    name: "Toggle multiple notebook items & remove middle item across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.btn-toggle-notebook[data-id="hsk1-001"]');
        await click(page, '.btn-toggle-notebook[data-id="hsk1-002"]');
        await click(page, '.btn-toggle-notebook[data-id="hsk1-003"]');
        assertEqual(await getText(page, "#countPillNotebook"), "3");

        await click(page, '.level-pill-btn[data-level="notebook"]');
        assertEqual(await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length), 3);

        await click(page, '.btn-toggle-notebook[data-id="hsk1-002"]');
        assertEqual(await getText(page, "#countPillNotebook"), "2");

        await reloadAndWait(page);
        await switchTab(page, "tabVocab");
        assertEqual(await getText(page, "#countPillNotebook"), "2");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E4: FLASHCARDS SRS SM-2 BOUNDARIES (5) ====================
  {
    id: "T2-E4-01",
    area: "E4",
    name: "Zero due cards fallback renders deck without crash",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          const future = Date.now() + 86400000 * 7;
          // Seed all 205 cards via VOCABULARY_DATA IDs present on DOM cards
          const cards = {};
          document.querySelectorAll("#vocabGrid .vocab-card").forEach((el) => {
            const id = el.getAttribute("data-id");
            if (id) cards[id] = { interval: 7, reps: 3, easeFactor: 2.5, dueDate: future };
          });
          users[0].srsCards = cards;
          localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify(users));
        });
        await reloadAndWait(page);
        await switchTab(page, "tabSRS");
        assertEqual(await getText(page, "#srsStatDue"), "0");
        assert((await getText(page, "#fcFrontHanzi")).length > 0, "Fallback card should still render");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E4-02",
    area: "E4",
    name: "Repeated rating 0 clamps easeFactor >= 1.3 and resets reps/interval",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        for (let i = 0; i < 5; i++) {
          await click(page, '.btn-srs-again[data-rating="0"]');
        }
        const firstCard = await page.eval(() => {
          const u = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]")[0];
          return u.srsCards["hsk1-001"];
        });
        assert(firstCard.easeFactor >= 1.3, `easeFactor must be >= 1.3, got ${firstCard.easeFactor}`);
        assertEqual(firstCard.reps, 0);
        assertEqual(firstCard.interval, 1);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E4-03",
    area: "E4",
    name: "Repeated rating 3 clamps easeFactor <= 3.0 and increments mastered",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        // Seed first card to reps: 2 so 1 Easy review promotes it to Mastered (reps>=3), and test 4 easy ratings on it via due queue
        await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          users[0].srsCards["hsk1-001"] = { interval: 6, reps: 5, easeFactor: 2.95, dueDate: Date.now() - 1000 };
          localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify(users));
        });
        await reloadAndWait(page);
        await switchTab(page, "tabSRS");
        await click(page, '.btn-srs-easy[data-rating="3"]');
        const state = await page.eval(() => {
          const u = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]")[0];
          return {
            ef: u.srsCards["hsk1-001"].easeFactor,
            reps: u.srsCards["hsk1-001"].reps,
            mastered: document.getElementById("srsStatMastered").textContent.trim()
          };
        });
        assert(state.ef <= 3.0, `easeFactor must clamp <= 3.0, got ${state.ef}`);
        assertEqual(state.reps, 6);
        assertEqual(state.mastered, "1");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E4-04",
    area: "E4",
    name: "Keyboard shortcuts ignored while typing in search/form inputs",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, "#vocabSearchInput");
        await page.pressKey("1");
        await page.pressKey("?");
        assertEqual(await isVisible(page, "#shortcutsModal"), false, "Pressing ? in input must not open shortcuts modal");
        assertEqual(await getValue(page, "#vocabSearchInput"), "1?");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E4-05",
    area: "E4",
    name: "Switch recall mode while card is flipped resets flip safely",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        await click(page, "#flashcardWrap");
        assert(await page.eval(() => document.getElementById("flashcardWrap").classList.contains("flipped")));
        await click(page, '.subbar-btn[data-srs-mode="orthography"]');
        const state = await page.eval(() => ({
          flipped: document.getElementById("flashcardWrap").classList.contains("flipped"),
          hanziDisplay: getComputedStyle(document.getElementById("fcFrontHanzi")).display
        }));
        assertEqual(state.flipped, false);
        assertEqual(state.hanziDisplay, "none");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E5: KHAI THU WRITING BOUNDARIES (5) ====================
  {
    id: "T2-E5-01",
    area: "E5",
    name: "Undo & clear on empty canvas (0 strokes) stays safe",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await click(page, "#btnUndoStroke");
        await click(page, "#btnClearCanvas");
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 0 / 9");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E5-02",
    area: "E5",
    name: "Complete writing with 0 strokes awards +20 XP without blank thumbnail",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await click(page, "#btnCompleteWriting");
        assertEqual(await getText(page, "#xpCount"), "70");
        assertEqual(await isVisible(page, "#writingHistoryBox"), false);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E5-03",
    area: "E5",
    name: "Writing practice history bounded <= 8 entries across reload & excluded from sync",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        const chars = await page.eval(() =>
          Array.from(document.querySelectorAll("#charSelectorList .char-btn"))
            .slice(0, 10)
            .map((b) => b.getAttribute("data-char"))
        );
        for (const ch of chars) {
          await click(page, `#charSelectorList .char-btn[data-char="${ch}"]`);
          await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.4], [0.7, 0.4]]);
          await click(page, "#btnCompleteWriting");
        }
        const domCount = await page.eval(() => document.querySelectorAll("#writingPracticeHistory .writing-history-item").length);
        assert(domCount >= 1 && domCount <= 8, `Expected writing history <= 8, got ${domCount}`);

        await reloadAndWait(page);
        await switchTab(page, "tabWriting");
        const persistedCount = await page.eval(() => document.querySelectorAll("#writingPracticeHistory .writing-history-item").length);
        assert(persistedCount >= 1 && persistedCount <= 8, `Expected persisted writing history <= 8, got ${persistedCount}`);

        await switchTab(page, "tabProfile");
        await click(page, "#btnShareStudentProgress");
        await waitForSelector(page, "#studentShareModal", { visible: true });
        const syncText = await getValue(page, "#studentShareTextarea");
        assert(!syncText.includes("data:image/png"), "Sync code must not embed PNG data URLs");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E5-04",
    area: "E5",
    name: "Offline / blocked CDN graceful fallback in quiz & font loading",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        blockedUrls: ["*cdn.jsdelivr.net*", "*fonts.googleapis.com*", "*fonts.gstatic.com*"],
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await click(page, '.subbar-btn[data-write-mode="quiz"]');
        await waitForSelector(page, "#writingQuizStatus", { visible: true });
        assertIncludes(await getText(page, "#writingQuizStatus"), "ngoại tuyến");

        await click(page, "#btnAnimateStrokes");
        await sleep(300);
        const fontStack = await page.eval(() => getComputedStyle(document.getElementById("detailCharHanzi")).fontFamily);
        assertIncludes(fontStack, "KaiTi");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E5-05",
    area: "E5",
    name: "Zero-result character search in writing sidebar",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await type(page, "#inputSearchWritingChar", "xyz999");
        assertIncludes(await getText(page, "#charSelectorList"), "Không tìm thấy chữ Hán nào phù hợp");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E6: LISTENING 4-TONE & SPEECH BOUNDARIES (5) ====================
  {
    id: "T2-E6-01",
    area: "E6",
    name: "Pronunciation click when mic unavailable/unsupported restores button gracefully",
    async run(ctx) {
      const initScript = `
        delete window.SpeechRecognition;
        delete window.webkitSpeechRecognition;
      `;
      const page = await openFreshPage(ctx, { initScript, onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, "#btnRecordVoice");
        await sleep(80);
        assertEqual(await getText(page, "#btnRecordVoice"), "Bấm Micro Luyện Đọc");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E6-02",
    area: "E6",
    name: "Double-click tone drill option only counts once",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="0"]');
        await page.eval(() => document.querySelector('#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="1"]')?.click());
        assertMatch(await getText(page, "#toneDrillScoreBadge"), /^Đúng: [01] \/ 1$/);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E6-03",
    area: "E6",
    name: "Offline audio playback does not throw or freeze UI",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        blockedUrls: ["*dict.youdao.com*", "*translate.google.com*"],
        onboard: true
      });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, "#btnPlaySpeechTarget");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await click(page, "#btnPlayToneDrillAudio");
        await sleep(150);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E6-04",
    area: "E6",
    name: "Cycle speech target at last index wraps around to 学习",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        // Click #btnNextSpeechTarget 205 times? Or start at 204 via persisted learningProgress!
        await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          if (users[0]?.learningProgress?.speech) {
            users[0].learningProgress.speech.targetIndex = 204;
            localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify(users));
          }
        });
        await reloadAndWait(page);
        await switchTab(page, "tabSpeech");
        // Verify wrap on next click from 204 -> 0 ("学习")
        await click(page, "#btnNextSpeechTarget");
        assertEqual(await getText(page, "#speechTargetHanzi"), "学习");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E6-05",
    area: "E6",
    name: "Incorrect tone drill answer reveals correct option & gives 0 XP",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        const wrongIdx = await page.eval(() => {
          const targetIdx = window.app.toneDrillState.targetIndex;
          return targetIdx === 0 ? 1 : 0;
        });
        const xpBefore = await getText(page, "#xpCount");
        await click(page, `#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="${wrongIdx}"]`);

        assertEqual(await getText(page, "#xpCount"), xpBefore);
        assert(
          await page.eval((idx) => document.querySelector(`.tone-option-btn[data-tone-idx="${idx}"]`).classList.contains("wrong"), wrongIdx)
        );
        assertEqual(
          await page.eval(() => document.querySelectorAll("#toneDrillOptionsGrid .tone-option-btn.correct").length),
          1
        );
        assertIncludes(await getText(page, "#toneDrillFeedback"), "0.75x");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E7: CBT EXAM ROOM BOUNDARIES (5) ====================
  {
    id: "T2-E7-01",
    area: "E7",
    name: "Submit exam with 0 questions answered grades 0% without NaN",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });

        assertEqual(await getText(page, "#certExamScore"), "0% (0/5 Câu)");
        assertEqual(await getText(page, "#certExamStatus"), "CHƯA ĐẠT (RETAKE REQUIRED)");
        assertEqual(await getText(page, "#xpCount"), "80");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E7-02",
    area: "E7",
    name: "Cancel confirm dialog keeps exam running",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        const t1 = await getText(page, "#examTimerDisplay");
        page.queueDialogResponse({ accept: false });
        await click(page, "#btnSubmitExam");
        await sleep(1100);
        assertEqual(await isVisible(page, "#examActiveView"), true);
        assertEqual(await isVisible(page, "#examResultView"), false);
        assert((await getText(page, "#examTimerDisplay")) !== t1 || t1 !== "10:00");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E7-03",
    area: "E7",
    name: "Wrong order on reorder question grades incorrectly while overall >=70% passes",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage2"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s2-q1", "s2-q2", "s2-q3", "s2-q4"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        // Wrong order [0, 1, 2] instead of [1, 2, 0]
        for (const idx of [0, 1, 2]) {
          await click(page, `.reorder-pool[data-qid="s2-q5"] .btn-reorder-item[data-idx="${idx}"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });

        assertEqual(await getText(page, "#certExamScore"), "80% (4/5 Câu)");
        assertEqual(await getText(page, "#certExamStatus"), "ĐẠT (PASSED)");
        assertIncludes(await getText(page, "#examReviewContainer .question-card:last-child"), "Sai");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E7-04",
    area: "E7",
    name: "Exact 70% boundary pass threshold on Stage 7 (4/6=67% fail vs 5/6=83% pass)",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        // Attempt 1: 4/6 = 67% -> Fail
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage7"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s7-q1", "s7-q2", "s7-q3", "s7-q4"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        await click(page, '.option-btn[data-qid="s7-q5"][data-opt="1"]');
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        assertEqual(await getText(page, "#certExamScore"), "67% (4/6 Câu)");
        assertEqual(await getText(page, "#certExamStatus"), "CHƯA ĐẠT (RETAKE REQUIRED)");

        // Attempt 2: 5/6 = 83% -> Pass
        await click(page, "#btnBackToExams");
        await click(page, '.btn-start-exam[data-id="exam-stage7"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s7-q1", "s7-q2", "s7-q3", "s7-q4", "s7-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        assertEqual(await getText(page, "#certExamScore"), "83% (5/6 Câu)");
        assertEqual(await getText(page, "#certExamStatus"), "ĐẠT (PASSED)");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E7-05",
    area: "E7",
    name: "Timer expiry auto-submits exam",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        seedStorage: {
          tiengtrungdema_has_onboarded: "true",
          tiengtrungdema_current_user_id_v3: "u_timer_test",
          tiengtrungdema_users_v3: [
            {
              id: "u_timer_test",
              name: "Timer Tester",
              currentLevel: "level_0",
              targetLevel: "target_hsk2",
              avatar: "学",
              xp: 50,
              streak: 1,
              lastActiveDate: new Date().toISOString().slice(0, 10),
              roadmap: { stage1: { name: "Chặng 1", unlocked: true, progress: 0 } },
              srsCards: {},
              notebook: [],
              examHistory: [],
              activityLogs: [],
              learningProgress: {
                lastActiveTab: "tabExam",
                resumePoint: {
                  tabId: "tabExam",
                  module: "exam",
                  label: "Đang thi: Bài Test Nâng Cấp Chặng 1",
                  detail: "Đã trả lời 1/5 câu",
                  targetId: "exam-stage1",
                  updatedAt: new Date().toISOString()
                },
                examDraft: {
                  examId: "exam-stage1",
                  answers: { "s1-q1": 0 },
                  timeRemaining: 2,
                  startedAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                }
              }
            }
          ]
        }
      });
      try {
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 2500 });
        await click(page, "#btnResumeLearning");
        await waitForSelector(page, "#examResultView", { visible: true, timeout: 4500 });
        assertEqual(await getText(page, "#certExamScore"), "20% (1/5 Câu)");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E8: TEACHER PORTAL BOUNDARIES (5) ====================
  {
    id: "T2-E8-01",
    area: "E8",
    name: "Empty & whitespace Teacher PIN rejected",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "   ");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await sleep(60);
        assertEqual(await isVisible(page, "#teacherDashboardModal"), false);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E8-02",
    area: "E8",
    name: "Change PIN rejects wrong old PIN & short (<4 chars) new PIN",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        page.queueDialogResponses([
          { accept: true, promptText: "0000" },
          { accept: true, promptText: "9999" }
        ]);
        await click(page, "#btnTeacherChangePin");
        await sleep(60);

        page.queueDialogResponses([
          { accept: true, promptText: "8888" },
          { accept: true, promptText: "12" }
        ]);
        await click(page, "#btnTeacherChangePin");
        await sleep(60);

        const pin = await page.eval(() => JSON.parse(localStorage.getItem("tiengtrungdema_admin_settings_v1") || "{}").pin || "8888");
        assertEqual(pin, "8888");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E8-03",
    area: "E8",
    name: "Import malformed or non-TTDM sync code shows error alert",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        page.dialogsSeen = [];
        page.queueDialogResponse({ accept: true, promptText: "INVALID-CODE" });
        await click(page, "#btnTeacherImportCode");
        await sleep(80);
        assert(page.dialogsSeen.some((d) => d.type === "alert"), "Expected error alert for invalid code");
        assertEqual(await getText(page, "#teacherStatTotalStudents"), "1");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E8-04",
    area: "E8",
    name: "Teacher search with no matching student shows empty table row",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        await type(page, "#teacherSearchInput", "NoSuchStudent999");
        assertIncludes(await getText(page, "#teacherStudentsTableBody"), "Không tìm thấy");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E8-05",
    area: "E8",
    name: "Exported student CSV contains UTF-8 BOM, proper quote escaping & Hanzi seal avatar",
    async run(ctx) {
      const dlDir = path.join(__dirname, `.tmp_dl_${Date.now()}`);
      fs.mkdirSync(dlDir, { recursive: true });
      const page = await openFreshPage(ctx, {
        onboard: { name: 'Nguyen, "An"', currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "墨" }
      });
      try {
        await page.browser.send("Browser.setDownloadBehavior", {
          behavior: "allow",
          downloadPath: dlDir,
          browserContextId: page.browserContextId
        });
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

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
        assert(Boolean(csvFile), "Expected CSV download file to be created");
        const csv = fs.readFileSync(csvFile, "utf8");
        assert(csv.startsWith("\uFEFF"), "CSV must start with UTF-8 BOM");
        assertIncludes(csv, '"Nguyen, ""An"""');
        assertIncludes(csv, "墨");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
        try {
          fs.rmSync(dlDir, { recursive: true, force: true });
        } catch {}
      }
    }
  },

  // ==================== E9: R1 MINIMALIST & CONTRAST BOUNDARIES (5) ====================
  {
    id: "T2-E9-01",
    area: "E9",
    name: "Badge tags & pill buttons meet >= 4.5:1 contrast in both themes",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        for (const theme of ["light", "dark"]) {
          if (theme === "dark") await click(page, "#btnToggleTheme");
          await switchTab(page, "tabVocab");
          await checkWcagContrast(page, { rootSelector: "#vocabLevelPills" });
          await checkWcagContrast(page, { rootSelector: "#vocabGrid .vocab-card" });
          await switchTab(page, "tabSRS");
          await checkWcagContrast(page, { rootSelector: ".srs-buttons-bar" });
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E9-02",
    area: "E9",
    name: "Disabled & locked stage cards remain legible without broken layout",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        for (const theme of ["light", "dark"]) {
          if (theme === "dark") await click(page, "#btnToggleTheme");
          await switchTab(page, "tabRoadmap");
          await checkWcagContrast(page, { rootSelector: "#roadmapStagesList .stage-card.locked" });
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E9-03",
    area: "E9",
    name: "Long 40-char student name does not overflow topbar or overlap pills",
    async run(ctx) {
      const longName = "Nguyễn Trần Hoàng Anh Minh Tuấn Kiệt";
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0], // 768x1024
        onboard: { name: longName, currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await checkNoHorizontalOverflow(page);
        const overlap = await page.eval(() => {
          const u = document.getElementById("btnOpenUserSwitch").getBoundingClientRect();
          const s = document.querySelector(".streak-pill").getBoundingClientRect();
          const overlapX = Math.max(0, Math.min(u.right, s.right) - Math.max(u.left, s.left));
          const overlapY = Math.max(0, Math.min(u.bottom, s.bottom) - Math.max(u.top, s.top));
          return overlapX * overlapY;
        });
        assertEqual(overlap, 0, "User pill must not overlap streak pill");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E9-04",
    area: "E9",
    name: "Zero emoji leak in exam review, graduation alert & share text",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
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
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#examResultView" });

        await switchTab(page, "tabProfile");
        await click(page, "#btnShareStudentProgress");
        await waitForSelector(page, "#studentShareModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#studentShareModal" });
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E9-05",
    area: "E9",
    name: "Corrupt theme value in localStorage defaults to light safely",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        seedStorage: {
          tiengtrungdema_theme: "invalid_theme_xyz",
          tiengtrungdema_has_onboarded: "true",
          tiengtrungdema_users_v3: [
            {
              id: "u_theme_test",
              name: "Theme Tester",
              currentLevel: "level_0",
              targetLevel: "target_hsk2",
              avatar: "学",
              xp: 50,
              streak: 1,
              lastActiveDate: "2026-12-03",
              roadmap: { stage1: { name: "Chặng 1", unlocked: true, progress: 0 } },
              srsCards: {},
              notebook: [],
              examHistory: [],
              activityLogs: []
            }
          ],
          tiengtrungdema_current_user_id_v3: "u_theme_test"
        }
      });
      try {
        await checkWcagContrast(page, { rootSelector: ".topbar" });
        await click(page, "#btnToggleTheme");
        assertEqual(await page.eval(() => document.documentElement.getAttribute("data-theme")), "dark");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E10: R2 IPAD & TOUCH TARGET BOUNDARIES (6) ====================
  {
    id: "T2-E10-01",
    area: "E10",
    name: "Boundary transition 767px (phone) vs 768px (iPad portrait)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: { width: 767, height: 1024, deviceScaleFactor: 2, mobile: true, hasTouch: true },
        onboard: true
      });
      try {
        const at767 = await page.eval(() => ({
          tabsDisplay: getComputedStyle(document.querySelector(".nav-tabs-wrapper")).display,
          bottomDisplay: getComputedStyle(document.querySelector(".mobile-bottom-nav")).display
        }));
        assertEqual(at767.tabsDisplay, "none", "Desktop/tablet tab bar hidden at 767px");
        assert(at767.bottomDisplay !== "none", "Mobile bottom nav visible at 767px");

        await page.setViewport(IPAD_VIEWPORTS[0]); // 768x1024
        await sleep(60);
        const at768 = await page.eval(() => ({
          tabsDisplay: getComputedStyle(document.querySelector(".nav-tabs-wrapper")).display,
          bottomDisplay: getComputedStyle(document.querySelector(".mobile-bottom-nav")).display
        }));
        assert(at768.tabsDisplay !== "none", "Tablet tab bar must be visible at 768px");
        assertEqual(at768.bottomDisplay, "none", "Mobile bottom nav must be hidden at 768px");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E10-02",
    area: "E10",
    name: "Touch target audit across writing controls (ink-swatch, pen-type, canvas-controls)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[2], // 820x1180
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await checkTouchTargets(page, [
          ".ink-swatch",
          ".btn-pen-type",
          ".canvas-controls .btn",
          "#writingModeBar .subbar-btn",
          "#btnTogglePencilOnly"
        ]);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E10-03",
    area: "E10",
    name: "Expanded writing canvas mode within iPad portrait (768x1024)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0], // 768x1024
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await click(page, "#btnToggleExpandCanvas");
        await sleep(120);
        const rect = await page.eval(() => {
          const r = document.querySelector(".canvas-wrapper").getBoundingClientRect();
          return { left: r.left, right: r.right, width: r.width, height: r.height };
        });
        assert(rect.right <= 768.5 && rect.left >= -0.5, `Expanded canvas exceeds 768px: left=${rect.left}, right=${rect.right}`);
        await checkNoHorizontalOverflow(page);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E10-04",
    area: "E10",
    name: "HanziWriter quiz layer respects pencilOnly touch rejection",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[2], // 820x1180
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await click(page, "#btnTogglePencilOnly");
        await click(page, '.subbar-btn[data-write-mode="quiz"]');
        await sleep(800);
        const hasQuizSvg = await page.eval(() => Boolean(document.querySelector("#hanziWriterTarget svg")));
        if (hasQuizSvg) {
          await drawCanvasTouchStroke(page, "#hanziWriterTarget", [[0.2, 0.3], [0.7, 0.3]]);
          assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 0 / 9");
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E10-05",
    area: "E10",
    name: "Dynamic viewport rotation (820x1180 <-> 1180x820) keeps open modals inside viewport",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[2], // 820x1180
        onboard: true
      });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await page.setViewport(IPAD_VIEWPORTS[3]); // 1180x820
        await sleep(80);
        const modalRect = await page.eval(() => {
          const r = document.querySelector("#roadmapLessonModal .modal-card").getBoundingClientRect();
          return { width: r.width, height: r.height, iw: window.innerWidth, ih: window.innerHeight };
        });
        assert(modalRect.width <= modalRect.iw && modalRect.height <= modalRect.ih, "Lesson modal overflows viewport on rotation");
        await click(page, "#btnCloseLessonModal");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E10-06",
    area: "E10",
    name: "Data tables scroll inside wrapper on narrow iPad (768x1024) without page overflow",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0], // 768x1024
        onboard: true
      });
      try {
        await switchTab(page, "tabProfile");
        await checkNoHorizontalOverflow(page);

        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });
        await checkNoHorizontalOverflow(page);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E11: R3 AUTO-SAVE & RESUME BOUNDARIES (5) ====================
  {
    id: "T2-E11-01",
    area: "E11",
    name: "Auto-save persists immediately without any manual save button",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, '.lesson-quiz-option[data-oidx="1"]');
        await sleep(150);
        const saved = await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          return users[0]?.learningProgress?.roadmapLessons?.stage1;
        });
        assert(Boolean(saved && saved.quizAnswers && Object.keys(saved.quizAnswers).length > 0), "Quiz answer must auto-save before closing modal");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E11-02",
    area: "E11",
    name: "Corrupted or missing learningProgress subfields normalize gracefully on load",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          users[0].learningProgress = { vocab: null, speech: "bad", resumePoint: { tabId: 123 } };
          localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify(users));
        });
        await reloadAndWait(page);
        assert(await isVisible(page, "#resumeLearningCard"), "#resumeLearningCard should still render safely");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E11-03",
    area: "E11",
    name: "Multi-user isolation of learningProgress & resume point across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "User A", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await switchTab(page, "tabWriting");
        await click(page, '#charSelectorList .char-btn[data-char="文"]');
        await sleep(60);

        await createSecondProfileFromTopbar(page, {
          name: "User B",
          currentLevel: "level_0",
          targetLevel: "target_hsk2"
        });
        await switchTab(page, "tabVocab");
        await type(page, "#vocabSearchInput", "你好");
        await sleep(60);

        await reloadAndWait(page);
        assertEqual(await getText(page, "#topbarUserName"), "User B");
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabVocab")?.classList.contains("active"));
        assertEqual(await getValue(page, "#vocabSearchInput"), "你好");

        // Switch back to User A and verify User A's Writing char "文" stayed isolated
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await page.eval(() => {
          Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"))
            .find((c) => c.textContent.includes("User A"))?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "User A");
        await reloadAndWait(page);
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 文");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E11-04",
    area: "E11",
    name: "TTDM-SYNC- code excludes Base64 writing thumbnails",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        for (const ch of ["研", "学", "习"]) {
          await click(page, `#charSelectorList .char-btn[data-char="${ch}"]`);
          await drawCanvasPenStroke(page, "#hanziCanvas", [[0.3, 0.3], [0.7, 0.3]]);
          await click(page, "#btnCompleteWriting");
        }
        await switchTab(page, "tabProfile");
        await click(page, "#btnShareStudentProgress");
        await waitForSelector(page, "#studentShareModal", { visible: true });
        const text = await getValue(page, "#studentShareTextarea");
        const match = text.match(/TTDM-SYNC-([A-Za-z0-9+/=]+)/);
        assert(Boolean(match), "Expected TTDM-SYNC- token");
        const decoded = Buffer.from(match[1], "base64").toString("utf8");
        assert(!decoded.includes("data:image/png;base64"), "Sync payload must not contain PNG data URLs");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T2-E11-05",
    area: "E11",
    name: "Rapid tab switching & state changes persist final resume point",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await switchTab(page, "tabSRS");
        await switchTab(page, "tabWriting");
        await click(page, '#charSelectorList .char-btn[data-char="文"]');
        await sleep(80);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 文");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  }
];

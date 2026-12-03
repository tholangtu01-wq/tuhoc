/**
 * Tier 1: Feature Coverage E2E Tests (61 tests across E1-E11).
 */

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

function makeSyncCodeForStudent(student) {
  const payload = {
    app: "tiengtrungdema",
    type: "student_progress_sync",
    v: "3.4",
    timestamp: new Date().toISOString(),
    student
  };
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json, "utf8").toString("base64");
  return `TTDM-SYNC-${b64}`;
}

async function createSecondProfileFromTopbar(page, { name, currentLevel, targetLevel, avatar = "文" }) {
  await click(page, "#btnOpenUserSwitch");
  await waitForSelector(page, "#userSwitchModal", { visible: true });
  await click(page, "#btnAddNewUserFromModal");
  await onboardUser(page, { name, currentLevel, targetLevel, avatar, fallbackFirstAvatar: true });
}

export const TIER1_TESTS = [
  // ==================== E1: ONBOARDING & PROFILE SWITCHER (5) ====================
  {
    id: "T1-E1-01",
    area: "E1",
    name: "First-visit onboarding modal auto-open & Hanzi seal creation",
    async run(ctx) {
      const page = await openFreshPage(ctx);
      try {
        await waitForSelector(page, "#onboardingModal", { visible: true });
        const avatars = await page.eval(() =>
          Array.from(document.querySelectorAll(".avatar-choice-btn")).map((b) => b.getAttribute("data-avatar"))
        );
        assertEqual(JSON.stringify(avatars), JSON.stringify(HANZI_SEAL_AVATARS), "8 Hanzi seal avatars");

        await onboardUser(page, {
          name: "Minh Anh",
          currentLevel: "level_hsk1",
          targetLevel: "target_hsk4",
          avatar: "墨",
          fallbackFirstAvatar: false
        });

        assertEqual(await getText(page, "#topbarUserName"), "Minh Anh");
        assertEqual(await getText(page, "#topbarUserAvatar"), "墨");
        assertIncludes(await getText(page, "#roadmapGreetingName"), "Minh Anh");

        const storage = await page.eval(() => ({
          hasOnboarded: localStorage.getItem("tiengtrungdema_has_onboarded"),
          users: JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]")
        }));
        assertEqual(storage.hasOnboarded, "true");
        assertEqual(storage.users.length, 1);
        assertEqual(storage.users[0].name, "Minh Anh");
        assertEqual(storage.users[0].avatar, "墨");
        assertEqual(storage.users[0].roadmap.stage1.passedTest, true);
        assertEqual(storage.users[0].roadmap.stage2.unlocked, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E1-02",
    area: "E1",
    name: "Onboarding level/target auto-sync disables lower targets",
    async run(ctx) {
      const page = await openFreshPage(ctx);
      try {
        await waitForSelector(page, "#onboardingModal", { visible: true });
        await select(page, "#inputCurrentLevel", "level_hsk4");
        const syncState = await page.eval(() => {
          const sel = document.getElementById("inputTargetLevel");
          const opts = Array.from(sel.options).map((o) => ({ value: o.value, disabled: o.disabled }));
          return { value: sel.value, opts };
        });
        for (const v of ["target_hsk1", "target_hsk2", "target_hsk3", "target_hsk4"]) {
          const opt = syncState.opts.find((o) => o.value === v);
          assert(opt && opt.disabled === true, `${v} should be disabled for level_hsk4`);
        }
        assertEqual(syncState.value, "target_hsk5", "Target should auto-advance to target_hsk5");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E1-03",
    area: "E1",
    name: "Create second profile & switch between profiles across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Minh Anh", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "学" }
      });
      try {
        await createSecondProfileFromTopbar(page, {
          name: "Hoang Long",
          currentLevel: "level_hsk3",
          targetLevel: "target_hsk6",
          avatar: "文"
        });
        assertEqual(await getText(page, "#topbarUserName"), "Hoang Long");

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        const cardCount = await page.eval(() => document.querySelectorAll("#userSwitchModalList .user-switch-card").length);
        assertEqual(cardCount, 2, "Should display 2 profile cards");

        await page.eval(() => {
          const cards = Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"));
          const target = cards.find((c) => c.textContent.includes("Minh Anh"));
          target?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "Minh Anh");

        await reloadAndWait(page);
        assertEqual(await getText(page, "#topbarUserName"), "Minh Anh");
        assertEqual(await getText(page, "#xpCount"), "50");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E1-04",
    area: "E1",
    name: "Edit active profile target level from Profile tab",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Minh Anh", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "学" }
      });
      try {
        await switchTab(page, "tabProfile");
        await click(page, "#btnEditUserProfile");
        await waitForSelector(page, "#onboardingModal", { visible: true });
        await select(page, "#inputTargetLevel", "target_academic");
        await click(page, '#onboardingForm button[type="submit"]');
        await waitForFunction(page, () => getComputedStyle(document.getElementById("onboardingModal")).display === "none");

        assertIncludes(await getText(page, "#profileBigTarget"), "Học thuật");
        assertIncludes(await getText(page, "#topbarUserTarget"), "Học thuật");

        await reloadAndWait(page);
        assertIncludes(await getText(page, "#topbarUserTarget"), "Học thuật");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E1-05",
    area: "E1",
    name: "Delete non-active profile via User Switcher",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "User A", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "学" }
      });
      try {
        await createSecondProfileFromTopbar(page, {
          name: "User B",
          currentLevel: "level_0",
          targetLevel: "target_hsk3",
          avatar: "文"
        });
        // Switch back to User A so User B is non-active
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await page.eval(() => {
          const cards = Array.from(document.querySelectorAll("#userSwitchModalList .user-switch-card"));
          cards.find((c) => c.textContent.includes("User A"))?.click();
        });
        await waitForFunction(page, () => document.getElementById("topbarUserName")?.textContent.trim() === "User A");

        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        page.queueDialogResponse({ accept: true });
        await click(page, "#userSwitchModalList .btn-delete-user");

        await waitForFunction(
          page,
          () => document.querySelectorAll("#userSwitchModalList .user-switch-card").length === 1
        );
        const remainingName = await getText(page, "#userSwitchModalList .user-switch-card");
        assertIncludes(remainingName, "User A");

        await reloadAndWait(page);
        const usersLen = await page.eval(() => JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]").length);
        assertEqual(usersLen, 1);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E2: ROADMAP 7 STAGES & LESSON RUNNER (6) ====================
  {
    id: "T1-E2-01",
    area: "E2",
    name: "Render all 7 roadmap stages with initial lock state",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Beginner", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        const stages = await page.eval(() =>
          Array.from(document.querySelectorAll("#roadmapStagesList .stage-card")).map((c) => ({
            unlocked: c.classList.contains("unlocked"),
            locked: c.classList.contains("locked"),
            hasLearnBtn: Boolean(c.querySelector(".btn-learn-stage"))
          }))
        );
        assertEqual(stages.length, 7, "Should render 7 stages");
        assertEqual(stages[0].unlocked, true);
        assertEqual(stages[0].hasLearnBtn, true);
        for (let i = 1; i < 7; i++) {
          assertEqual(stages[i].locked, true, `Stage ${i + 1} should be locked`);
          assertEqual(stages[i].hasLearnBtn, false, `Stage ${i + 1} should not have learn button`);
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E2-02",
    area: "E2",
    name: "Daily Goal card renders 3 tasks & initial progress",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        assertEqual(await getText(page, "#taskProgressFlashcard"), "0/5");
        assertEqual(await getText(page, "#taskProgressWriting"), "0/2");
        assertEqual(await getText(page, "#taskProgressSpeech"), "0/3");
        assertIncludes(await getText(page, "#dailyGoalStatusBadge"), "Đang thực hiện (0/3)");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E2-03",
    area: "E2",
    name: "Interactive lesson modal opens with theory, vocab & quiz",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        assertEqual(await getText(page, "#lessonStageBadge"), "Chặng 1: Nhập Môn");
        const counts = await page.eval(() => ({
          sections: document.querySelectorAll("#lessonModalBody .lesson-section-box").length,
          speaks: document.querySelectorAll("#lessonModalBody .btn-lesson-speak").length,
          options: document.querySelectorAll("#lessonModalBody .lesson-quiz-option").length
        }));
        assertEqual(counts.sections, 3);
        assert(counts.speaks >= 3, "Should render audio vocab buttons");
        assertEqual(counts.options, 4);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E2-04",
    area: "E2",
    name: "Lesson mini-quiz immediate feedback & explanation",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, '.lesson-quiz-option[data-correct="false"]');

        const quizState = await page.eval(() => {
          const opts = Array.from(document.querySelectorAll("#lessonModalBody .lesson-quiz-option"));
          const explain = document.querySelector("#lessonModalBody .lesson-quiz-explain");
          return {
            wrongCount: opts.filter((o) => o.classList.contains("wrong")).length,
            correctCount: opts.filter((o) => o.classList.contains("correct")).length,
            allDisabled: opts.every((o) => o.disabled),
            explainVisible: explain ? getComputedStyle(explain).display !== "none" : false
          };
        });
        assertEqual(quizState.wrongCount, 1);
        assertEqual(quizState.correctCount, 1);
        assertEqual(quizState.allDisabled, true);
        assertEqual(quizState.explainVisible, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E2-05",
    area: "E2",
    name: "Complete Stage 1 lesson awards +40 XP & enables checkpoint button",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");
        await waitForFunction(page, () => getComputedStyle(document.getElementById("roadmapLessonModal")).display === "none");

        assertEqual(await getText(page, "#xpCount"), "90");
        assert(await isVisible(page, '.btn-take-checkpoint-test[data-stage="stage1"]'), "Checkpoint button should appear");
        assertIncludes(await getText(page, "#roadmapStagesList .stage-card"), "100%");

        await reloadAndWait(page);
        assertEqual(await getText(page, "#xpCount"), "90");
        assert(await isVisible(page, '.btn-take-checkpoint-test[data-stage="stage1"]'), "Checkpoint button persists");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E2-06",
    area: "E2",
    name: "Stage checkpoint launch opens matching exam in CBT Exam Room",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await click(page, "#btnFinishLesson");
        await waitForSelector(page, '.btn-take-checkpoint-test[data-stage="stage1"]', { visible: true });

        await click(page, '.btn-take-checkpoint-test[data-stage="stage1"]');
        await waitForFunction(page, () => document.getElementById("tabExam")?.classList.contains("active"));

        assert(await isVisible(page, "#examActiveView"), "Exam active view should become visible");
        assertIncludes(await getText(page, "#activeExamTitle"), "Bài Test Nâng Cấp Chặng 1");
        const qCount = await page.eval(() => document.querySelectorAll("#examQuestionsContainer .question-card").length);
        assertEqual(qCount, 5);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E3: DICTIONARY 205 WORDS & NOTEBOOK (5) ====================
  {
    id: "T1-E3-01",
    area: "E3",
    name: "Verify 205 vocabulary cards & accurate level pill counts",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        assertEqual(await getText(page, "#countPillAll"), "205");
        assertEqual(await getText(page, "#countPillHsk1"), "32");
        assertEqual(await getText(page, "#countPillHsk2"), "32");
        assertEqual(await getText(page, "#countPillHsk3"), "32");
        assertEqual(await getText(page, "#countPillHsk4"), "34");
        assertEqual(await getText(page, "#countPillHsk5"), "37");
        assertEqual(await getText(page, "#countPillAcademic"), "38");
        assertEqual(await getText(page, "#countPillNotebook"), "0");
        const cardCount = await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length);
        assertEqual(cardCount, 205);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E3-02",
    area: "E3",
    name: "Search by Hanzi, Pinyin, Han-Viet, and Vietnamese meaning",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");

        await type(page, "#vocabSearchInput", "研究");
        await waitForFunction(page, () => document.querySelectorAll("#vocabGrid .vocab-card").length > 0 && document.querySelectorAll("#vocabGrid .vocab-card").length < 10);
        assertIncludes(await getText(page, "#vocabGrid"), "研究");

        await type(page, "#vocabSearchInput", "yánjiū");
        await waitForFunction(page, () => document.querySelectorAll("#vocabGrid .vocab-card").length > 0 && document.querySelectorAll("#vocabGrid .vocab-card").length < 10);
        assertIncludes(await getText(page, "#vocabGrid"), "研究");

        await type(page, "#vocabSearchInput", "Nghiên Cứu");
        await waitForFunction(page, () => document.querySelectorAll("#vocabGrid .vocab-card").length > 0 && document.querySelectorAll("#vocabGrid .vocab-card").length < 10);
        assertIncludes(await getText(page, "#vocabGrid"), "研究");

        await type(page, "#vocabSearchInput", "phát triển");
        const meaningMatches = await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length);
        assert(meaningMatches >= 1 && meaningMatches < 50, `Expected targeted meaning matches, got ${meaningMatches}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E3-03",
    area: "E3",
    name: "Quick level pill & category dropdown combined filtering",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.level-pill-btn[data-level="academic"]');
        assertEqual(await getValue(page, "#levelFilterSelect"), "academic");

        await select(page, "#categoryFilterSelect", "Phương pháp nghiên cứu");
        const cards = await page.eval(() =>
          Array.from(document.querySelectorAll("#vocabGrid .vocab-card")).map((c) => c.textContent)
        );
        assert(cards.length > 0 && cards.length < 38, `Expected filtered academic subset, got ${cards.length}`);
        for (const text of cards) {
          assertIncludes(text, "Học thuật", "Every filtered card should be Học thuật / HSK 6");
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E3-04",
    area: "E3",
    name: "Flash-quiz study modes (hide-pinyin / hide-meaning & click-to-reveal)",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.study-mode-btn[data-mode="hide-pinyin"]');
        assert(
          await page.eval(() => document.getElementById("vocabGrid")?.classList.contains("mode-hide-pinyin")),
          "Grid should have mode-hide-pinyin"
        );
        await click(page, "#vocabGrid .vocab-card .pinyin-line span:first-child");
        assert(
          await page.eval(() => document.querySelector("#vocabGrid .vocab-card .pinyin-line span:first-child")?.classList.contains("revealed")),
          "Clicked pinyin should reveal"
        );

        await click(page, '.study-mode-btn[data-mode="hide-meaning"]');
        assert(
          await page.eval(() => document.getElementById("vocabGrid")?.classList.contains("mode-hide-meaning")),
          "Grid should have mode-hide-meaning"
        );
        await click(page, "#vocabGrid .vocab-card .meaning-text");
        assert(
          await page.eval(() => document.querySelector("#vocabGrid .vocab-card .meaning-text")?.classList.contains("revealed")),
          "Clicked meaning should reveal"
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E3-05",
    area: "E3",
    name: "Save & remove notebook word updates pill count & XP across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '#vocabGrid .btn-toggle-notebook[data-id="hsk1-001"]');
        assertEqual(await getText(page, "#countPillNotebook"), "1");
        assertEqual(await getText(page, "#xpCount"), "55");

        await click(page, '.level-pill-btn[data-level="notebook"]');
        assertEqual(
          await page.eval(() => document.querySelectorAll("#vocabGrid .vocab-card").length),
          1
        );

        await reloadAndWait(page);
        await switchTab(page, "tabVocab");
        assertEqual(await getText(page, "#countPillNotebook"), "1");
        await click(page, '.level-pill-btn[data-level="notebook"]');
        await click(page, '#vocabGrid .btn-toggle-notebook[data-id="hsk1-001"]');
        assertEqual(await getText(page, "#countPillNotebook"), "0");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E4: FLASHCARDS SRS SM-2 (5) ====================
  {
    id: "T1-E4-01",
    area: "E4",
    name: "Initial SRS stats & card render",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        assertEqual(await getText(page, "#srsStatTotal"), "205");
        assertEqual(await getText(page, "#srsStatDue"), "205");
        assertEqual(await getText(page, "#srsStatLearning"), "205");
        assertEqual(await getText(page, "#srsStatMastered"), "0");
        assertEqual(await getText(page, "#fcFrontHanzi"), "学习");
        assertEqual(await getText(page, "#fcFrontLevel"), "HSK 1");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E4-02",
    area: "E4",
    name: "3D card flip & back details render",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        await click(page, "#flashcardWrap");
        assert(
          await page.eval(() => document.getElementById("flashcardWrap")?.classList.contains("flipped")),
          "Card should gain .flipped class"
        );
        assertEqual(await getText(page, "#fcBackPinyin"), "xuéxí");
        assert((await getText(page, "#fcBackMeaning")).length > 5);
        assert((await getText(page, "#fcBackRadical")).length > 2);
        assert((await getText(page, "#fcBackEtymology")).length > 5);
        assertIncludes(await getText(page, "#fcBackExampleZh"), "学习");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E4-03",
    area: "E4",
    name: "Orthography active recall mode hides Hanzi on front",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        await click(page, '.subbar-btn[data-srs-mode="orthography"]');
        const state = await page.eval(() => ({
          hanziDisplay: getComputedStyle(document.getElementById("fcFrontHanzi")).display,
          promptDisplay: getComputedStyle(document.getElementById("fcFrontPromptHint")).display,
          promptText: document.getElementById("fcFrontPromptHint").textContent.trim(),
          hanViet: document.getElementById("fcFrontHanViet").textContent.trim()
        }));
        assertEqual(state.hanziDisplay, "none");
        assertEqual(state.promptDisplay, "block");
        assert(state.promptText.length > 5, "Prompt hint should show Vietnamese meaning");
        assertEqual(state.hanViet, "xuéxí (Học Tập)");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E4-04",
    area: "E4",
    name: "SM-2 rating updates interval, XP, daily goal & due count across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        await click(page, '.btn-srs-good[data-rating="2"]');
        assertEqual(await getText(page, "#xpCount"), "60");
        assertEqual(await getText(page, "#srsStatDue"), "204");
        assertEqual(await getText(page, "#fcFrontHanzi"), "老师");

        await reloadAndWait(page);
        await switchTab(page, "tabSRS");
        assertEqual(await getText(page, "#srsStatDue"), "204");
        const stored = await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          return { card: users[0].srsCards["hsk1-001"], goal: users[0].dailyGoal };
        });
        assertEqual(stored.card.reps, 1);
        assertEqual(stored.card.interval, 1);
        assertEqual(stored.goal.flashcard, 1);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E4-05",
    area: "E4",
    name: "SRS keyboard shortcuts (Space flip, key 4 rate)",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        await page.pressKey("Space");
        assert(
          await page.eval(() => document.getElementById("flashcardWrap")?.classList.contains("flipped")),
          "Space should flip flashcard"
        );
        await page.pressKey("4");
        assertEqual(await getText(page, "#xpCount"), "60");
        assertEqual(await getText(page, "#fcFrontHanzi"), "老师");

        const card = await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          return users[0].srsCards["hsk1-001"];
        });
        assertEqual(card.reps, 1);
        assertEqual(card.interval, 3);
        assert(Math.abs(card.easeFactor - 2.65) < 0.01, `Expected easeFactor ~2.65, got ${card.easeFactor}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E5: KHAI THU WRITING (6) ====================
  {
    id: "T1-E5-01",
    area: "E5",
    name: "Default character, LXGW WenKai font stack & Mi-Zi grid load",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 研");
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 0 / 9");
        assertEqual(await getText(page, "#detailCharHanzi"), "研");
        assertEqual(await getText(page, "#detailCharPinyin"), "yán");
        const metrics = await page.eval(() => {
          const r = document.getElementById("hanziCanvas").getBoundingClientRect();
          const font = getComputedStyle(document.getElementById("detailCharHanzi")).fontFamily;
          return { width: r.width, height: r.height, font };
        });
        assert(metrics.width >= 300 && metrics.height >= 300, `Canvas too small: ${metrics.width}x${metrics.height}`);
        assertIncludes(metrics.font, "LXGW WenKai");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E5-02",
    area: "E5",
    name: "Freehand pointer stroke increments counter, undo & clear",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        const beforeUrl = await page.eval(() => document.getElementById("hanziCanvas").toDataURL());

        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.3], [0.55, 0.3]]);
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.4, 0.25], [0.4, 0.65]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 2 / 9");
        const afterUrl = await page.eval(() => document.getElementById("hanziCanvas").toDataURL());
        assert(beforeUrl !== afterUrl, "Canvas pixels should change after drawing strokes");

        await click(page, "#btnUndoStroke");
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 1 / 9");

        await click(page, "#btnClearCanvas");
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 0 / 9");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E5-03",
    area: "E5",
    name: "4 pen types, 3 ink colors, 2 font styles & 3 grid types",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await click(page, '.btn-pen-type[data-pen="fountain"]');
        assert(
          await page.eval(() => document.querySelector('.btn-pen-type[data-pen="fountain"]').classList.contains("active"))
        );
        await click(page, '.btn-pen-type[data-pen="brush"]');
        assert(
          await page.eval(() => document.querySelector('.btn-pen-type[data-pen="brush"]').classList.contains("active"))
        );

        await click(page, '.ink-swatch[data-ink="#1d4ed8"]');
        assert(
          await page.eval(() => document.querySelector('.ink-swatch[data-ink="#1d4ed8"]').classList.contains("active"))
        );

        await select(page, "#selectWritingFont", "brush");
        assert(
          await page.eval(() => document.getElementById("detailCharHanzi").classList.contains("brush-font"))
        );

        await click(page, "#btnToggleGrid");
        assertIncludes(await getText(page, "#btnToggleGrid"), "Điền tự (田)");
        await click(page, "#btnToggleGrid");
        assertIncludes(await getText(page, "#btnToggleGrid"), "Hồi cung (回)");
        await click(page, "#btnToggleGrid");
        assertIncludes(await getText(page, "#btnToggleGrid"), "Mễ tự (米)");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E5-04",
    area: "E5",
    name: "Ghost toggle & stroke animation execution",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await click(page, "#btnToggleGhost");
        assertIncludes(await getText(page, "#btnToggleGhost"), "TẮT");
        await click(page, "#btnToggleGhost");
        assertIncludes(await getText(page, "#btnToggleGhost"), "BẬT");

        await click(page, "#btnAnimateStrokes");
        await waitForFunction(
          page,
          () => {
            const btnText = document.getElementById("btnAnimateStrokes")?.textContent || "";
            return btnText.includes("Nét Mẫu Bút Thuận") || Boolean(document.querySelector("#hanziWriterTarget svg"));
          },
          [],
          { timeout: 6000 }
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E5-05",
    area: "E5",
    name: "Complete writing saves thumbnail strip, +20 XP & daily goal",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.35], [0.65, 0.35]]);
        await click(page, "#btnCompleteWriting");

        assertEqual(await getText(page, "#xpCount"), "70");
        assert(await isVisible(page, "#writingHistoryBox"), "Writing history strip should become visible");
        const histInfo = await page.eval(() => {
          const item = document.querySelector("#writingPracticeHistory .writing-history-item");
          const img = item?.querySelector("img");
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          return {
            text: item?.textContent.trim() || "",
            imgSrc: img?.getAttribute("src") || "",
            writingGoal: users[0].dailyGoal.writing
          };
        });
        assertIncludes(histInfo.text, "研 (1 nét)");
        assertMatch(histInfo.imgSrc, /^data:image\/png;base64,/);
        assertEqual(histInfo.writingGoal, 1);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E5-06",
    area: "E5",
    name: "Character search, HSK filter & HanziWriter quiz mode switch",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await select(page, "#selectWritingLevel", "HSK 1");
        await type(page, "#inputSearchWritingChar", "học");
        await waitForSelector(page, '#charSelectorList .char-btn[data-char="学"]', { visible: true });
        await click(page, '#charSelectorList .char-btn[data-char="学"]');

        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 学");
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 0 / 8");

        await click(page, '.subbar-btn[data-write-mode="quiz"]');
        await waitForSelector(page, "#writingQuizStatus", { visible: true });
        const statusText = await getText(page, "#writingQuizStatus");
        assert(statusText.length > 10, "Quiz status message should appear");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E6: LISTENING 4-TONE & SPEECH (5) ====================
  {
    id: "T1-E6-01",
    area: "E6",
    name: "Speech production panel & target word navigation",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        assertEqual(await getText(page, "#speechTargetHanzi"), "学习");
        await click(page, "#btnNextSpeechTarget");
        assertEqual(await getText(page, "#speechTargetHanzi"), "老师");
        assertEqual(await getText(page, "#speechTargetPinyin"), "lǎoshī");
        assertEqual(await getText(page, "#speechTargetHanViet"), "Lão Sư");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E6-02",
    area: "E6",
    name: "Speech rate toggle (0.75x slow vs 1.0x normal) & TTS click",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.btn-speed-toggle[data-rate="0.75"]');
        assert(
          await page.eval(() => document.querySelector('.btn-speed-toggle[data-rate="0.75"]').classList.contains("active"))
        );
        await click(page, "#btnPlaySpeechTarget");
        await sleep(100);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E6-03",
    area: "E6",
    name: "Switch to 4-tone perception drill & verify contour guide + 4 options",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        assertEqual(await isVisible(page, "#speechProductionPanel"), false);
        assertEqual(await isVisible(page, "#speechToneDrillPanel"), true);
        const counts = await page.eval(() => ({
          svgs: document.querySelectorAll(".tone-contour-guide svg").length,
          options: document.querySelectorAll("#toneDrillOptionsGrid .tone-option-btn").length
        }));
        assertEqual(counts.svgs, 4);
        assertEqual(counts.options, 4);
        assertEqual(await getText(page, "#toneDrillScoreBadge"), "Đúng: 0 / 0");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E6-04",
    area: "E6",
    name: "Tone drill answer selection updates score, feedback & disables options",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await click(page, "#btnPlayToneDrillAudio");
        await click(page, "#btnPlayToneDrillSlow");
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="0"]');

        const state = await page.eval(() => {
          const btns = Array.from(document.querySelectorAll("#toneDrillOptionsGrid .tone-option-btn"));
          return {
            allDisabled: btns.every((b) => b.disabled),
            correctCount: btns.filter((b) => b.classList.contains("correct")).length,
            feedbackVisible: getComputedStyle(document.getElementById("toneDrillFeedback")).display !== "none",
            score: document.getElementById("toneDrillScoreBadge").textContent.trim()
          };
        });
        assertEqual(state.allDisabled, true);
        assertEqual(state.correctCount, 1);
        assertEqual(state.feedbackVisible, true);
        assertMatch(state.score, /^Đúng: [01] \/ 1$/);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E6-05",
    area: "E6",
    name: "Next tone drill question & mocked AI pronunciation evaluation",
    async run(ctx) {
      const initScript = `
        const MockSpeechRecognition = class {
          start() {
            setTimeout(() => {
              if (this.onresult) {
                this.onresult({ results: [[{ transcript: "学习", confidence: 0.94 }]] });
              }
              if (this.onend) this.onend();
            }, 40);
          }
          stop() {}
        };
        window.SpeechRecognition = MockSpeechRecognition;
        window.webkitSpeechRecognition = MockSpeechRecognition;
      `;
      const page = await openFreshPage(ctx, { initScript, onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, "#btnRecordVoice");
        await waitForSelector(page, "#speechResultBox", { visible: true, timeout: 3000 });
        assertIncludes(await getText(page, "#speechMatchBadge"), "100%");
        assertIncludes(await getText(page, "#speechTranscriptLine"), "学习");
        assertEqual(await getText(page, "#xpCount"), "80");

        const speechGoal = await page.eval(
          () => JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]")[0].dailyGoal.speech
        );
        assertEqual(speechGoal, 1);

        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="0"]');
        await click(page, "#btnNextToneDrill");
        const resetState = await page.eval(() => ({
          enabledCount: Array.from(document.querySelectorAll("#toneDrillOptionsGrid .tone-option-btn")).filter((b) => !b.disabled).length,
          feedbackHidden: getComputedStyle(document.getElementById("toneDrillFeedback")).display === "none"
        }));
        assertEqual(resetState.enabledCount, 4);
        assertEqual(resetState.feedbackHidden, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E7: CBT EXAM ROOM (6) ====================
  {
    id: "T1-E7-01",
    area: "E7",
    name: "Exam suites list displays all 7 suites & metadata",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        const ids = await page.eval(() =>
          Array.from(document.querySelectorAll("#examSuitesList .btn-start-exam")).map((b) => b.getAttribute("data-id"))
        );
        assertEqual(ids.length, 7);
        assertEqual(ids[0], "exam-stage1");
        assertEqual(ids[6], "exam-stage7");
        const listText = await getText(page, "#examSuitesList");
        assertIncludes(listText, "5 câu hỏi");
        assertIncludes(listText, "6 câu hỏi");
        assertIncludes(listText, "70%");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E7-02",
    area: "E7",
    name: "Start exam displays countdown timer & question cards",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        await sleep(1250);
        const tickedTimer = await getText(page, "#examTimerDisplay");
        assert(/^09:5[6789]$/.test(tickedTimer), `Timer should tick down into 09:5x for 10m exam, got ${tickedTimer}`);
        assertEqual(
          await page.eval(() => document.querySelectorAll("#examQuestionsContainer .question-card").length),
          5
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E7-03",
    area: "E7",
    name: "Multiple-choice selection & reorder phrase assembly",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage2"]');
        await waitForSelector(page, "#examActiveView", { visible: true });

        for (const qid of ["s2-q1", "s2-q2", "s2-q3", "s2-q4"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="0"]`);
        }
        await click(page, '.reorder-pool[data-qid="s2-q5"] .btn-reorder-item[data-idx="1"]');
        await click(page, '.reorder-pool[data-qid="s2-q5"] .btn-reorder-item[data-idx="2"]');
        await click(page, '.reorder-pool[data-qid="s2-q5"] .btn-reorder-item[data-idx="0"]');

        const selectedText = await getText(page, '.reorder-selected[data-qid="s2-q5"]');
        assertIncludes(selectedText, "我 (2)");
        assertIncludes(selectedText, "是 (3)");
        assertIncludes(selectedText, "大学生 (1)");
        assertEqual(
          await page.eval(() => document.querySelectorAll("#examQuestionsContainer .option-btn.selected").length),
          4
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E7-04",
    area: "E7",
    name: "Pass Stage 1 checkpoint (>=70%) awards certificate, promotes Stage 2 & logs history",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Minh Anh", currentLevel: "level_0", targetLevel: "target_hsk2" }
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

        assertEqual(await getText(page, "#certStudentName"), "Minh Anh");
        assertEqual(await getText(page, "#certExamScore"), "100% (5/5 Câu)");
        assertEqual(await getText(page, "#certExamStatus"), "ĐẠT (PASSED)");
        assertMatch(await getText(page, "#certExamHash"), /^HSK-/);
        assert(await isVisible(page, "#btnGoToNextStage"));

        await click(page, "#btnGoToNextStage");
        await waitForFunction(page, () => document.getElementById("tabRoadmap")?.classList.contains("active"));
        const stage2Unlocked = await page.eval(() =>
          document.querySelectorAll("#roadmapStagesList .stage-card")[1]?.classList.contains("unlocked")
        );
        assertEqual(stage2Unlocked, true);

        await reloadAndWait(page);
        const stage2AfterReload = await page.eval(() =>
          document.querySelectorAll("#roadmapStagesList .stage-card")[1]?.classList.contains("unlocked")
        );
        assertEqual(stage2AfterReload, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E7-05",
    area: "E7",
    name: "Fail exam (<70%) shows retake alert & does not unlock next stage",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "Minh Anh", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        for (const qid of ["s1-q1", "s1-q2", "s1-q3", "s1-q4", "s1-q5"]) {
          await click(page, `.option-btn[data-qid="${qid}"][data-opt="1"]`);
        }
        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });

        assertEqual(await getText(page, "#certExamScore"), "0% (0/5 Câu)");
        assertEqual(await getText(page, "#certExamStatus"), "CHƯA ĐẠT (RETAKE REQUIRED)");
        assertIncludes(await getText(page, "#examGraduationAlert"), "CHƯA ĐẠT ĐIỂM NÂNG CẤP");
        assertEqual(await isVisible(page, "#btnGoToNextStage"), false);
        assertEqual(await getText(page, "#xpCount"), "80", "50 initial + 30 attempt XP");

        await switchTab(page, "tabRoadmap");
        const stage2Locked = await page.eval(() =>
          document.querySelectorAll("#roadmapStagesList .stage-card")[1]?.classList.contains("locked")
        );
        assertEqual(stage2Locked, true);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E7-06",
    area: "E7",
    name: "Exam history appears in Profile tab & survives reload",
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

        await reloadAndWait(page);
        await switchTab(page, "tabProfile");
        const rowText = await getText(page, "#profileExamHistoryTableBody");
        assertIncludes(rowText, "Bài Test Nâng Cấp Chặng 1");
        assertIncludes(rowText, "100% (5/5)");
        assertIncludes(rowText, "ĐẠT");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E8: TEACHER PORTAL (5) ====================
  {
    id: "T1-E8-01",
    area: "E8",
    name: "PIN gate rejects invalid PIN & accepts default PIN 8888",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });

        await type(page, "#inputTeacherPin", "1234");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await sleep(60);
        assertEqual(await isVisible(page, "#teacherDashboardModal"), false);
        assertEqual(await getValue(page, "#inputTeacherPin"), "");

        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });
        assertEqual(await isVisible(page, "#teacherAuthModal"), false);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E8-02",
    area: "E8",
    name: "Teacher dashboard stats, search & target filter",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "An", currentLevel: "level_0", targetLevel: "target_hsk2" }
      });
      try {
        await createSecondProfileFromTopbar(page, {
          name: "Binh",
          currentLevel: "level_hsk1",
          targetLevel: "target_academic"
        });
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        assertEqual(await getText(page, "#teacherStatTotalStudents"), "2");
        await select(page, "#teacherFilterTarget", "target_academic");
        const acadRows = await page.eval(() => document.querySelectorAll("#teacherStudentsTableBody tr").length);
        assertEqual(acadRows, 1);
        assertIncludes(await getText(page, "#teacherStudentsTableBody"), "Binh");

        await select(page, "#teacherFilterTarget", "all");
        await type(page, "#teacherSearchInput", "An");
        const searchRows = await page.eval(() => document.querySelectorAll("#teacherStudentsTableBody tr").length);
        assertEqual(searchRows, 1);
        assertIncludes(await getText(page, "#teacherStudentsTableBody"), "An");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E8-03",
    area: "E8",
    name: "Student detail modal displays accurate latest exam score & recent logs",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "An", currentLevel: "level_0", targetLevel: "target_hsk2" }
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

        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        const tableRowText = await getText(page, "#teacherStudentsTableBody");
        assert(!tableRowText.includes("undefined"), `Teacher table leaked undefined: ${tableRowText}`);
        assertIncludes(tableRowText, "5/5");

        await click(page, "#teacherStudentsTableBody .btn-teacher-view-detail");
        await waitForSelector(page, "#teacherStudentDetailModal", { visible: true });

        assertEqual(await getText(page, "#detailStudentName"), "An");
        assertEqual(
          await page.eval(() => document.querySelectorAll("#detailStudentRoadmapList > div").length),
          7
        );
        const examDetailText = await getText(page, "#detailStudentExamList");
        assert(!examDetailText.includes("undefined"), `Detail modal leaked undefined: ${examDetailText}`);
        assertIncludes(examDetailText, "5/5");
        assertIncludes(examDetailText, "Đạt");

        const firstLogText = await getText(page, "#detailStudentLogsList > div:first-child");
        assertIncludes(firstLogText, "Bài Test Nâng Cấp Chặng 1", "Newest log (slice(0,10)) should appear first");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E8-04",
    area: "E8",
    name: "Change Teacher PIN persists across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        page.queueDialogResponses([
          { accept: true, promptText: "8888" },
          { accept: true, promptText: "2468" }
        ]);
        await click(page, "#btnTeacherChangePin");
        await sleep(80);
        await click(page, "#btnCloseTeacherDashboardModal");

        await reloadAndWait(page);
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });

        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await sleep(60);
        assertEqual(await isVisible(page, "#teacherDashboardModal"), false, "Old PIN should be rejected");

        await type(page, "#inputTeacherPin", "2468");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E8-05",
    area: "E8",
    name: "Student progress sync code (TTDM-SYNC-) export & import",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        onboard: { name: "An", currentLevel: "level_0", targetLevel: "target_hsk2", avatar: "学" }
      });
      try {
        await switchTab(page, "tabProfile");
        await click(page, "#btnShareStudentProgress");
        await waitForSelector(page, "#studentShareModal", { visible: true });
        const shareVal = await getValue(page, "#studentShareTextarea");
        assertIncludes(shareVal, "TTDM-SYNC-");
        await click(page, "#btnCloseStudentShareModal");

        const externalSync = makeSyncCodeForStudent({
          id: "ext_tran_van_c",
          name: "Tran Van C",
          avatar: "文",
          currentLevel: "level_hsk2",
          targetLevel: "target_hsk5",
          xp: 320,
          streak: 4,
          createdAt: "2026-12-01",
          lastActiveDate: "2026-12-03",
          roadmap: { stage1: { name: "Chặng 1", unlocked: true, passedTest: true, progress: 100 } },
          examHistory: [],
          activityLogs: []
        });

        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });

        page.queueDialogResponse({ accept: true, promptText: externalSync });
        await click(page, "#btnTeacherImportCode");
        await waitForFunction(page, () =>
          document.getElementById("teacherStudentsTableBody")?.textContent.includes("Tran Van C")
        );
        assertIncludes(await getText(page, "#teacherStudentsTableBody"), "320 XP");

        await reloadAndWait(page);
        const imported = await page.eval(() =>
          JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]").find((u) => u.name === "Tran Van C")
        );
        assert(Boolean(imported), "Imported student should persist after reload");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E9: R1 MINIMALIST ZERO-EMOJI & WCAG CONTRAST (6) ====================
  {
    id: "T1-E9-01",
    area: "E9",
    name: "Zero decorative emojis in initial shell, topbar & all 7 tabs",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"]) {
          await switchTab(page, tabId);
          await checkZeroDecorativeEmojis(page);
        }
        await switchTab(page, "tabSpeech");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await checkZeroDecorativeEmojis(page);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E9-02",
    area: "E9",
    name: "Zero decorative emojis in all modals & dynamic share text",
    async run(ctx) {
      const page = await openFreshPage(ctx);
      try {
        // Onboarding modal
        await waitForSelector(page, "#onboardingModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#onboardingModal" });
        await onboardUser(page, { name: "Minh Anh", currentLevel: "level_hsk4", targetLevel: "target_hsk5" });

        // User switch modal
        await click(page, "#btnOpenUserSwitch");
        await waitForSelector(page, "#userSwitchModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#userSwitchModal" });
        await click(page, "#btnCloseUserSwitchModal");

        // Lesson modal
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#roadmapLessonModal" });
        await click(page, "#btnCloseLessonModal");

        // User guide modal (all 7 sections)
        await click(page, "#btnOpenUserGuide");
        await waitForSelector(page, "#userGuideModal", { visible: true });
        for (const guideKey of ["roadmap", "vocab", "srs", "writing", "speech", "exam", "security"]) {
          await click(page, `.guide-tab-btn[data-guide="${guideKey}"]`);
          await checkZeroDecorativeEmojis(page, { scopeSelector: "#userGuideModal" });
        }
        await click(page, "#btnCloseUserGuideModal");

        // Shortcuts modal
        await click(page, "#btnOpenShortcuts");
        await waitForSelector(page, "#shortcutsModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#shortcutsModal" });
        await click(page, "#btnCloseShortcutsModal");

        // Share student modal
        await switchTab(page, "tabProfile");
        await click(page, "#btnShareStudentProgress");
        await waitForSelector(page, "#studentShareModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#studentShareModal" });
        await click(page, "#btnCloseStudentShareModal");

        // Teacher Auth, Dashboard, Cloud & Student Detail modals
        await click(page, "#btnOpenTeacherPortal");
        await waitForSelector(page, "#teacherAuthModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#teacherAuthModal" });
        await type(page, "#inputTeacherPin", "8888");
        await click(page, '#teacherAuthForm button[type="submit"]');
        await waitForSelector(page, "#teacherDashboardModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#teacherDashboardModal" });

        await click(page, "#teacherStudentsTableBody .btn-teacher-view-detail");
        await waitForSelector(page, "#teacherStudentDetailModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#teacherStudentDetailModal" });
        await click(page, "#btnCloseStudentDetailModal");

        await click(page, "#btnTeacherCloudSettings");
        await waitForSelector(page, "#teacherCloudModal", { visible: true });
        await checkZeroDecorativeEmojis(page, { scopeSelector: "#teacherCloudModal" });
        await click(page, "#btnCloseTeacherCloudModal");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E9-03",
    area: "E9",
    name: "WCAG AA >= 4.5:1 text contrast across all 7 tabs (Light Theme)",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"]) {
          await switchTab(page, tabId);
          await checkWcagContrast(page);
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E9-04",
    area: "E9",
    name: "WCAG AA >= 4.5:1 text contrast across all 7 tabs & certificate (Dark Theme)",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnToggleTheme");
        assertEqual(await page.eval(() => document.documentElement.getAttribute("data-theme")), "dark");

        for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"]) {
          await switchTab(page, tabId);
          await checkWcagContrast(page);
        }

        // Complete an exam and verify .certificate-view contrast in dark mode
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
    id: "T1-E9-05",
    area: "E9",
    name: "Clear typography hierarchy & zero text clipping/overlap",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"]) {
          await switchTab(page, tabId);
          const issues = await page.eval(() => {
            const problems = [];
            const bodyStyle = getComputedStyle(document.body);
            const fs = parseFloat(bodyStyle.fontSize);
            const lh = parseFloat(bodyStyle.lineHeight);
            if (lh && fs && lh / fs < 1.35) {
              problems.push(`Body lineHeight/fontSize ratio too tight: ${(lh / fs).toFixed(2)}`);
            }
            const controls = document.querySelectorAll(".tab-btn, .level-pill-btn, .study-mode-btn, .btn-pen-type, .subbar-btn");
            for (const c of controls) {
              const s = getComputedStyle(c);
              if (s.display === "none" || c.offsetParent === null) continue;
              if (c.scrollWidth > c.clientWidth + 3) {
                problems.push(`Clipped control "${c.textContent.trim().slice(0, 25)}": scrollWidth=${c.scrollWidth} > clientWidth=${c.clientWidth}`);
              }
            }
            return problems;
          });
          assertEqual(issues.length, 0, `Typography/clipping issues on ${tabId}: ${issues.join("; ")}`);
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E9-06",
    area: "E9",
    name: "Dark/light theme toggle persists across reload",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, "#btnToggleTheme");
        assertEqual(await page.eval(() => document.documentElement.getAttribute("data-theme")), "dark");
        await reloadAndWait(page);
        assertEqual(await page.eval(() => document.documentElement.getAttribute("data-theme")), "dark");
        assertEqual(await page.eval(() => localStorage.getItem("tiengtrungdema_theme")), "dark");

        await click(page, "#btnToggleTheme");
        await reloadAndWait(page);
        assertEqual(await page.eval(() => document.documentElement.getAttribute("data-theme")), "light");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E10: R2 IPAD VIEWPORTS, >=44PX TARGETS & CANVAS (6) ====================
  {
    id: "T1-E10-01",
    area: "E10",
    name: "768x1024 iPad Portrait uses tablet header/nav (not phone bottom bar)",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0],
        onboard: true
      });
      try {
        const navState = await page.eval(() => ({
          tabsVisible: getComputedStyle(document.querySelector(".nav-tabs-wrapper")).display !== "none",
          bottomNavDisplay: getComputedStyle(document.querySelector(".mobile-bottom-nav")).display
        }));
        assertEqual(navState.tabsVisible, true, ".nav-tabs-wrapper should be visible at 768x1024");
        assertEqual(navState.bottomNavDisplay, "none", ".mobile-bottom-nav should be hidden at 768x1024");
        await checkNoHorizontalOverflow(page);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E10-02",
    area: "E10",
    name: "No horizontal overflow across all 6 standard iPad viewports & 7 tabs",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0],
        onboard: true
      });
      try {
        for (const vp of IPAD_VIEWPORTS) {
          await page.setViewport(vp);
          await sleep(40);
          for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"]) {
            await switchTab(page, tabId);
            await checkNoHorizontalOverflow(page);
          }
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E10-03",
    area: "E10",
    name: "Primary buttons, nav tabs & controls meet >= 44x44px touch target size",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[2], // 820x1180
        onboard: true
      });
      try {
        const selectors = [
          ".tab-btn", ".btn", ".level-pill-btn", ".study-mode-btn",
          ".btn-pen-type", ".ink-swatch", ".subbar-btn", ".btn-speed-toggle",
          ".tone-option-btn", ".option-btn"
        ];
        for (const tabId of ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech"]) {
          await switchTab(page, tabId);
          await checkTouchTargets(page, selectors);
        }
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E10-04",
    area: "E10",
    name: "Khai Thu writing canvas square aspect ratio & zero page scroll during pen/touch drag",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[2], // 820x1180
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        const canvasMeta = await page.eval(() => {
          const c = document.getElementById("hanziCanvas");
          const wrap = document.querySelector(".canvas-wrapper");
          const r = c.getBoundingClientRect();
          return {
            width: r.width,
            height: r.height,
            touchAction: getComputedStyle(c).touchAction,
            wrapTouchAction: getComputedStyle(wrap).touchAction,
            scrollYBefore: window.scrollY,
            scrollXBefore: window.scrollX
          };
        });
        assert(Math.abs(canvasMeta.width - canvasMeta.height) <= 2, `Canvas not square: ${canvasMeta.width}x${canvasMeta.height}`);
        assert(
          canvasMeta.touchAction === "none" || canvasMeta.wrapTouchAction === "none",
          "Canvas or wrapper must have touch-action: none"
        );

        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.2, 0.2], [0.8, 0.8]]);
        await sleep(1300);
        await drawCanvasTouchStroke(page, "#hanziCanvas", [[0.2, 0.8], [0.8, 0.2]]);

        const after = await page.eval(() => ({
          scrollY: window.scrollY,
          scrollX: window.scrollX,
          counter: document.getElementById("writingStrokeCounter").textContent.trim()
        }));
        assertEqual(after.scrollY, canvasMeta.scrollYBefore, "Page must not scroll vertically during canvas stroke");
        assertEqual(after.scrollX, canvasMeta.scrollXBefore, "Page must not scroll horizontally during canvas stroke");
        assertEqual(after.counter, "Nét: 2 / 9");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E10-05",
    area: "E10",
    name: "Apple Pencil mode (pencilOnly) & 1.2s smart palm rejection",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[4], // 1024x1366
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await click(page, "#btnTogglePencilOnly");
        assertIncludes(await getText(page, "#btnTogglePencilOnly"), "BẬT");

        await drawCanvasTouchStroke(page, "#hanziCanvas", [[0.2, 0.3], [0.7, 0.3]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 0 / 9", "Touch must be rejected in pencilOnly mode");

        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.2, 0.3], [0.7, 0.3]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 1 / 9", "Pen stroke must succeed");

        await click(page, "#btnTogglePencilOnly");
        assertIncludes(await getText(page, "#btnTogglePencilOnly"), "TẮT");

        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.3, 0.5], [0.7, 0.5]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 2 / 9");

        // Immediate touch (< 300ms after pen) should be rejected by 1.2s smart palm rejection
        await drawCanvasTouchStroke(page, "#hanziCanvas", [[0.4, 0.2], [0.4, 0.8]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 2 / 9");

        await sleep(1350);
        await drawCanvasTouchStroke(page, "#hanziCanvas", [[0.4, 0.2], [0.4, 0.8]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 3 / 9");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E10-06",
    area: "E10",
    name: "Switching to Writing tab after load & viewport rotation keeps canvas & strokes intact",
    async run(ctx) {
      const page = await openFreshPage(ctx, {
        viewport: IPAD_VIEWPORTS[0], // 768x1024
        onboard: true
      });
      try {
        await switchTab(page, "tabWriting");
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.4], [0.75, 0.4]]);
        assertEqual(await getText(page, "#writingStrokeCounter"), "Nét: 1 / 9");

        await page.setViewport(IPAD_VIEWPORTS[1]); // rotate to 1024x768
        await sleep(250);
        await switchTab(page, "tabVocab");
        await switchTab(page, "tabWriting");
        await sleep(150);

        const state = await page.eval(() => {
          const r = document.getElementById("hanziCanvas").getBoundingClientRect();
          return {
            width: r.width,
            height: r.height,
            counter: document.getElementById("writingStrokeCounter").textContent.trim()
          };
        });
        assert(state.width > 200 && state.height > 200, "Canvas dimensions must stay valid");
        assertEqual(state.counter, "Nét: 1 / 9", "Switching tabs must preserve strokes rather than wiping them");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },

  // ==================== E11: R3 AUTO-SAVE & EXACT RESUME (6) ====================
  {
    id: "T1-E11-01",
    area: "E11",
    name: "Roadmap lesson mid-way auto-save (quiz & scroll) + resume card",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await click(page, '.btn-learn-stage[data-stage="stage1"]');
        await waitForSelector(page, "#roadmapLessonModal", { visible: true });

        assert(await isVisible(page, "#lessonAutoSaveStatus"), "#lessonAutoSaveStatus should be visible inside lesson modal");
        await click(page, '.lesson-quiz-option[data-oidx="1"]');
        await page.eval(() => {
          const b = document.getElementById("lessonModalBody");
          b.scrollTop = 180;
          b.dispatchEvent(new Event("scroll"));
        });
        await sleep(80);

        await click(page, "#btnCancelLesson");
        await reloadAndWait(page);

        assert(await isVisible(page, "#resumeLearningCard"), "#resumeLearningCard must appear after reload");
        assertIncludes(await getText(page, "#resumeLearningTitle"), "Chặng 1");
        assert((await getText(page, "#resumeLearningMeta")).length > 0);
        await click(page, "#btnResumeLearning");

        await waitForSelector(page, "#roadmapLessonModal", { visible: true, timeout: 2500 });
        const restored = await page.eval(() => {
          const opt = document.querySelector('#lessonModalBody .lesson-quiz-option[data-oidx="1"]');
          return {
            optDisabled: Boolean(opt?.disabled),
            scrollTop: document.getElementById("lessonModalBody")?.scrollTop || 0
          };
        });
        assertEqual(restored.optDisabled, true, "Answered quiz option should remain answered/disabled on resume");
        assert(restored.scrollTop >= 120, `Expected restored scrollTop ~180, got ${restored.scrollTop}`);
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E11-02",
    area: "E11",
    name: "Dictionary filter, mode & last-viewed word auto-save & resume",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabVocab");
        await click(page, '.level-pill-btn[data-level="hsk3"]');
        await click(page, '.study-mode-btn[data-mode="hide-meaning"]');
        await type(page, "#vocabSearchInput", "tígāo");
        await sleep(80);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabVocab")?.classList.contains("active"));

        assertEqual(await getValue(page, "#vocabSearchInput"), "tígāo");
        assertEqual(await getValue(page, "#levelFilterSelect"), "hsk3");
        assert(
          await page.eval(() => document.getElementById("vocabGrid")?.classList.contains("mode-hide-meaning")),
          "hide-meaning mode should restore"
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E11-03",
    area: "E11",
    name: "SRS card index, recall mode & flip state auto-save & resume",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSRS");
        await click(page, '.subbar-btn[data-srs-mode="orthography"]');
        await click(page, '.btn-srs-good[data-rating="2"]');
        assertEqual(await getText(page, "#fcBackHanziDisplay"), "老师");
        await click(page, "#flashcardWrap");
        await sleep(80);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabSRS")?.classList.contains("active"));

        const srsRestored = await page.eval(() => ({
          modeActive: document.querySelector('.subbar-btn[data-srs-mode="orthography"]')?.classList.contains("active"),
          due: document.getElementById("srsStatDue")?.textContent.trim(),
          backHanzi: document.getElementById("fcBackHanziDisplay")?.textContent.trim()
        }));
        assertEqual(srsRestored.modeActive, true);
        assertEqual(srsRestored.due, "204");
        assertEqual(srsRestored.backHanzi, "老师");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E11-04",
    area: "E11",
    name: "Khai Thu writing char, pen, ink, grid, pencilOnly & history auto-save & resume",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabWriting");
        await click(page, '#charSelectorList .char-btn[data-char="学"]');
        await click(page, '.btn-pen-type[data-pen="fountain"]');
        await click(page, '.ink-swatch[data-ink="#1d4ed8"]');
        await select(page, "#selectWritingFont", "brush");
        await click(page, "#btnToggleGrid"); // tian
        await click(page, "#btnTogglePencilOnly"); // ON
        await click(page, "#btnToggleGhost"); // OFF
        await drawCanvasPenStroke(page, "#hanziCanvas", [[0.25, 0.4], [0.7, 0.4]]);
        await click(page, "#btnCompleteWriting");
        await sleep(80);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabWriting")?.classList.contains("active"));

        assertEqual(await getText(page, "#canvasCharInfo"), "Chữ: 学");
        assertEqual(await getValue(page, "#selectWritingFont"), "brush");
        assertIncludes(await getText(page, "#btnToggleGrid"), "Điền tự (田)");
        assertIncludes(await getText(page, "#btnTogglePencilOnly"), "BẬT");
        assertIncludes(await getText(page, "#btnToggleGhost"), "TẮT");
        assert(await isVisible(page, "#writingHistoryBox"), "Writing practice thumbnail history should restore after reload");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E11-05",
    area: "E11",
    name: "Speech mode, target word, rate & tone drill state auto-save & resume",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabSpeech");
        await click(page, '.btn-speed-toggle[data-rate="0.75"]');
        await click(page, "#btnNextSpeechTarget");
        await click(page, "#btnNextSpeechTarget");
        await click(page, '.subbar-btn[data-speech-mode="tone-drill"]');
        await click(page, '#toneDrillOptionsGrid .tone-option-btn[data-tone-idx="0"]');
        await sleep(80);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForFunction(page, () => document.getElementById("tabSpeech")?.classList.contains("active"));

        assert(await isVisible(page, "#speechToneDrillPanel"), "Tone drill panel should restore");
        assertMatch(await getText(page, "#toneDrillScoreBadge"), /\/ 1$/);
        assert(
          await page.eval(() => document.querySelector('.btn-speed-toggle[data-rate="0.75"]')?.classList.contains("active")),
          "0.75x speed should persist"
        );
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  },
  {
    id: "T1-E11-06",
    area: "E11",
    name: "Active CBT exam draft auto-save & resume (plus clear on submit)",
    async run(ctx) {
      const page = await openFreshPage(ctx, { onboard: true });
      try {
        await switchTab(page, "tabExam");
        await click(page, '.btn-start-exam[data-id="exam-stage1"]');
        await waitForSelector(page, "#examActiveView", { visible: true });
        await click(page, '.option-btn[data-qid="s1-q1"][data-opt="0"]');
        await click(page, '.option-btn[data-qid="s1-q2"][data-opt="1"]');
        await sleep(1100);

        await reloadAndWait(page);
        await waitForSelector(page, "#btnResumeLearning", { visible: true, timeout: 1500 });
        await click(page, "#btnResumeLearning");
        await waitForSelector(page, "#examActiveView", { visible: true, timeout: 2500 });

        const draftState = await page.eval(() => ({
          q1Selected: document.querySelector('.option-btn[data-qid="s1-q1"][data-opt="0"]')?.classList.contains("selected"),
          q2Selected: document.querySelector('.option-btn[data-qid="s1-q2"][data-opt="1"]')?.classList.contains("selected"),
          timer: document.getElementById("examTimerDisplay")?.textContent.trim()
        }));
        assertEqual(draftState.q1Selected, true);
        assertEqual(draftState.q2Selected, true);
        assert(draftState.timer !== "10:00", "Remaining timer should be < 10:00");

        page.queueDialogResponse({ accept: true });
        await click(page, "#btnSubmitExam");
        await waitForSelector(page, "#examResultView", { visible: true });
        await reloadAndWait(page);

        const examDraftAfterSubmit = await page.eval(() => {
          const users = JSON.parse(localStorage.getItem("tiengtrungdema_users_v3") || "[]");
          return users[0]?.learningProgress?.examDraft ?? null;
        });
        assertEqual(examDraftAfterSubmit, null, "examDraft must clear on exam submit");
        assertNoUncaughtErrors(page);
      } finally {
        await page.close();
      }
    }
  }
];

/**
 * Per-User Learning Progress Store (Auto-Save & Exact-Position Resume)
 * DOM-free ES module managing user.learningProgress and bounded writing thumbnail history.
 */

import { ROADMAP_LESSONS } from "../data/roadmapLessons.js";

export const WRITING_HISTORY_PREFIX = "tiengtrungdema_writing_history_v1_";
export const MAX_WRITING_HISTORY = 8;

const isPlainObject = (val) => Boolean(val && typeof val === "object" && !Array.isArray(val));

const dedupeStrings = (arr) => {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (typeof item === "string" && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
};

const dedupeNonNegInts = (arr) => {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (typeof item === "number" && Number.isFinite(item) && item >= 0) {
      const n = Math.floor(item);
      if (!seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
  }
  return out;
};

const createEmptyLessonEntry = () => ({
  visitedSections: [],
  activeSectionIndex: 0,
  scrollTop: 0,
  quizAnswers: {},
  completed: false,
  updatedAt: null
});

const normalizeLessonEntry = (raw) => {
  const src = isPlainObject(raw) ? raw : {};
  const quizAnswers = {};
  if (isPlainObject(src.quizAnswers)) {
    for (const [k, v] of Object.entries(src.quizAnswers)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        quizAnswers[k] = v;
      }
    }
  }
  return {
    visitedSections: dedupeNonNegInts(src.visitedSections),
    activeSectionIndex:
      typeof src.activeSectionIndex === "number" && Number.isFinite(src.activeSectionIndex) && src.activeSectionIndex >= 0
        ? Math.floor(src.activeSectionIndex)
        : 0,
    scrollTop:
      typeof src.scrollTop === "number" && Number.isFinite(src.scrollTop) && src.scrollTop >= 0
        ? src.scrollTop
        : 0,
    quizAnswers,
    completed: typeof src.completed === "boolean" ? src.completed : false,
    updatedAt: typeof src.updatedAt === "string" ? src.updatedAt : null
  };
};

const normalizeResumePoint = (raw, fallbackTab = "tabRoadmap") => {
  if (!isPlainObject(raw)) return null;
  return {
    tabId: typeof raw.tabId === "string" && raw.tabId.trim() ? raw.tabId : fallbackTab,
    module: typeof raw.module === "string" ? raw.module : "",
    label: typeof raw.label === "string" ? raw.label : "",
    detail: typeof raw.detail === "string" ? raw.detail : "",
    targetId: raw.targetId !== undefined ? raw.targetId : null,
    subState: isPlainObject(raw.subState) ? { ...raw.subState } : null,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString()
  };
};

const normalizeExamDraft = (raw) => {
  if (!isPlainObject(raw) || typeof raw.examId !== "string" || !raw.examId.trim()) {
    return null;
  }
  const answers = {};
  if (isPlainObject(raw.answers)) {
    for (const [k, v] of Object.entries(raw.answers)) {
      if (Array.isArray(v)) {
        answers[k] = [...v];
      } else if (v !== undefined) {
        answers[k] = v;
      }
    }
  }
  return {
    examId: raw.examId,
    answers,
    timeRemaining:
      typeof raw.timeRemaining === "number" && Number.isFinite(raw.timeRemaining)
        ? Math.max(0, raw.timeRemaining)
        : null,
    startedAt: typeof raw.startedAt === "string" ? raw.startedAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString()
  };
};

export const createDefaultProgressState = () => ({
  lastActiveTab: "tabRoadmap",
  resumePoint: null,
  roadmapLessons: {},
  vocab: {
    query: "",
    level: "all",
    category: "all",
    studyMode: "full",
    learnedIds: [],
    lastVocabId: null
  },
  srs: {
    currentCardId: null,
    recallMode: "recognition",
    isFlipped: false,
    sessionReviewedIds: []
  },
  writing: {
    char: "研",
    mode: "freehand",
    penType: "ballpoint",
    inkColor: "#18181b",
    fontStyle: "kaiti",
    gridType: "mi",
    pencilOnly: false,
    showGhost: true,
    levelFilter: "all",
    practicedChars: {}
  },
  speech: {
    mode: "production",
    targetWordId: null,
    targetIndex: 0,
    speechRate: 0.92,
    practicedIds: [],
    toneDrillState: {
      setIndex: 0,
      targetIndex: 0,
      correct: 0,
      total: 0,
      answered: false
    }
  },
  examDraft: null
});

export class LearningProgressStore {
  constructor(userManager, storage = globalThis.localStorage) {
    this.userManager = userManager;
    this.storage = storage === undefined ? globalThis.localStorage : storage;
  }

  ensureSchema(user) {
    const defaults = createDefaultProgressState();
    if (!isPlainObject(user)) {
      return defaults;
    }

    const raw = isPlainObject(user.learningProgress) ? user.learningProgress : {};
    const lastActiveTab =
      typeof raw.lastActiveTab === "string" && raw.lastActiveTab.trim()
        ? raw.lastActiveTab
        : defaults.lastActiveTab;

    const roadmapLessons = {};
    if (isPlainObject(raw.roadmapLessons)) {
      for (const [stageKey, entry] of Object.entries(raw.roadmapLessons)) {
        if (typeof stageKey === "string" && stageKey.trim()) {
          roadmapLessons[stageKey] = normalizeLessonEntry(entry);
        }
      }
    }

    const rawVocab = isPlainObject(raw.vocab) ? raw.vocab : {};
    const vocab = {
      query: typeof rawVocab.query === "string" ? rawVocab.query : defaults.vocab.query,
      level: typeof rawVocab.level === "string" ? rawVocab.level : defaults.vocab.level,
      category: typeof rawVocab.category === "string" ? rawVocab.category : defaults.vocab.category,
      studyMode: typeof rawVocab.studyMode === "string" ? rawVocab.studyMode : defaults.vocab.studyMode,
      learnedIds: dedupeStrings(rawVocab.learnedIds),
      lastVocabId: typeof rawVocab.lastVocabId === "string" && rawVocab.lastVocabId ? rawVocab.lastVocabId : null
    };

    const rawSrs = isPlainObject(raw.srs) ? raw.srs : {};
    const srs = {
      currentCardId: typeof rawSrs.currentCardId === "string" && rawSrs.currentCardId ? rawSrs.currentCardId : null,
      recallMode: typeof rawSrs.recallMode === "string" ? rawSrs.recallMode : defaults.srs.recallMode,
      isFlipped: typeof rawSrs.isFlipped === "boolean" ? rawSrs.isFlipped : defaults.srs.isFlipped,
      sessionReviewedIds: dedupeStrings(rawSrs.sessionReviewedIds)
    };

    const rawWriting = isPlainObject(raw.writing) ? raw.writing : {};
    const practicedChars = {};
    if (isPlainObject(rawWriting.practicedChars)) {
      for (const [ch, stats] of Object.entries(rawWriting.practicedChars)) {
        if (typeof ch === "string" && ch && isPlainObject(stats)) {
          practicedChars[ch] = {
            count: typeof stats.count === "number" && Number.isFinite(stats.count) && stats.count >= 0 ? stats.count : 1,
            lastPracticedAt: typeof stats.lastPracticedAt === "string" ? stats.lastPracticedAt : null,
            quizMistakes:
              typeof stats.quizMistakes === "number" && Number.isFinite(stats.quizMistakes) && stats.quizMistakes >= 0
                ? stats.quizMistakes
                : 0
          };
        }
      }
    }
    const writing = {
      char: typeof rawWriting.char === "string" && rawWriting.char ? rawWriting.char : defaults.writing.char,
      mode: typeof rawWriting.mode === "string" ? rawWriting.mode : defaults.writing.mode,
      penType: typeof rawWriting.penType === "string" ? rawWriting.penType : defaults.writing.penType,
      inkColor: typeof rawWriting.inkColor === "string" ? rawWriting.inkColor : defaults.writing.inkColor,
      fontStyle: typeof rawWriting.fontStyle === "string" ? rawWriting.fontStyle : defaults.writing.fontStyle,
      gridType: typeof rawWriting.gridType === "string" ? rawWriting.gridType : defaults.writing.gridType,
      pencilOnly: typeof rawWriting.pencilOnly === "boolean" ? rawWriting.pencilOnly : defaults.writing.pencilOnly,
      showGhost: typeof rawWriting.showGhost === "boolean" ? rawWriting.showGhost : defaults.writing.showGhost,
      levelFilter: typeof rawWriting.levelFilter === "string" ? rawWriting.levelFilter : defaults.writing.levelFilter,
      practicedChars
    };

    const rawSpeech = isPlainObject(raw.speech) ? raw.speech : {};
    const rawTone = isPlainObject(rawSpeech.toneDrillState) ? rawSpeech.toneDrillState : {};
    const speech = {
      mode: typeof rawSpeech.mode === "string" ? rawSpeech.mode : defaults.speech.mode,
      targetWordId: typeof rawSpeech.targetWordId === "string" && rawSpeech.targetWordId ? rawSpeech.targetWordId : null,
      targetIndex:
        typeof rawSpeech.targetIndex === "number" && Number.isFinite(rawSpeech.targetIndex) && rawSpeech.targetIndex >= 0
          ? Math.floor(rawSpeech.targetIndex)
          : defaults.speech.targetIndex,
      speechRate:
        typeof rawSpeech.speechRate === "number" && Number.isFinite(rawSpeech.speechRate) && rawSpeech.speechRate > 0
          ? rawSpeech.speechRate
          : defaults.speech.speechRate,
      practicedIds: dedupeStrings(rawSpeech.practicedIds),
      toneDrillState: {
        setIndex:
          typeof rawTone.setIndex === "number" && Number.isFinite(rawTone.setIndex) && rawTone.setIndex >= 0
            ? Math.floor(rawTone.setIndex)
            : 0,
        targetIndex:
          typeof rawTone.targetIndex === "number" && Number.isFinite(rawTone.targetIndex) && rawTone.targetIndex >= 0
            ? Math.floor(rawTone.targetIndex)
            : 0,
        correct:
          typeof rawTone.correct === "number" && Number.isFinite(rawTone.correct) && rawTone.correct >= 0
            ? Math.floor(rawTone.correct)
            : 0,
        total:
          typeof rawTone.total === "number" && Number.isFinite(rawTone.total) && rawTone.total >= 0
            ? Math.floor(rawTone.total)
            : 0,
        answered: typeof rawTone.answered === "boolean" ? rawTone.answered : false
      }
    };

    const normalized = {
      lastActiveTab,
      resumePoint: normalizeResumePoint(raw.resumePoint, lastActiveTab),
      roadmapLessons,
      vocab,
      srs,
      writing,
      speech,
      examDraft: normalizeExamDraft(raw.examDraft)
    };

    user.learningProgress = normalized;
    return user.learningProgress;
  }

  _getActiveUser() {
    return this.userManager?.currentUser || null;
  }

  _save() {
    if (this.userManager?.currentUser && typeof this.userManager.saveUsers === "function") {
      this.userManager.saveUsers();
    }
  }

  getState() {
    return this.ensureSchema(this._getActiveUser());
  }

  setActiveTab(tabId) {
    if (typeof tabId !== "string" || !tabId.trim()) return null;
    const state = this.getState();
    state.lastActiveTab = tabId;
    this._save();
    return tabId;
  }

  setResumePoint(descriptor) {
    const state = this.getState();
    if (descriptor === null) {
      state.resumePoint = null;
      this._save();
      return null;
    }
    if (!isPlainObject(descriptor)) {
      return state.resumePoint;
    }
    state.resumePoint = normalizeResumePoint(descriptor, state.lastActiveTab || "tabRoadmap");
    this._save();
    return state.resumePoint;
  }

  getResumePoint() {
    return this.getState().resumePoint || null;
  }

  saveLessonProgress(stageKey, patch = {}) {
    if (typeof stageKey !== "string" || !stageKey.trim()) return null;
    const state = this.getState();
    const prev = state.roadmapLessons[stageKey]
      ? normalizeLessonEntry(state.roadmapLessons[stageKey])
      : createEmptyLessonEntry();
    const p = isPlainObject(patch) ? patch : {};

    const mergedVisited = Array.isArray(p.visitedSections)
      ? dedupeNonNegInts([...prev.visitedSections, ...p.visitedSections])
      : prev.visitedSections;

    const mergedQuiz = { ...prev.quizAnswers };
    if (isPlainObject(p.quizAnswers)) {
      for (const [k, v] of Object.entries(p.quizAnswers)) {
        if (typeof v === "number" && Number.isFinite(v)) {
          mergedQuiz[k] = v;
        }
      }
    }

    const next = {
      visitedSections: mergedVisited,
      activeSectionIndex:
        typeof p.activeSectionIndex === "number" && Number.isFinite(p.activeSectionIndex) && p.activeSectionIndex >= 0
          ? Math.floor(p.activeSectionIndex)
          : prev.activeSectionIndex,
      scrollTop:
        typeof p.scrollTop === "number" && Number.isFinite(p.scrollTop) && p.scrollTop >= 0
          ? p.scrollTop
          : prev.scrollTop,
      quizAnswers: mergedQuiz,
      completed: typeof p.completed === "boolean" ? p.completed : prev.completed,
      updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString()
    };

    state.roadmapLessons[stageKey] = next;
    this._save();
    return next;
  }

  getLessonProgress(stageKey) {
    if (typeof stageKey !== "string" || !stageKey.trim()) return null;
    return this.getState().roadmapLessons[stageKey] || null;
  }

  getLearnedLessonsSummary() {
    const user = this._getActiveUser();
    const state = this.ensureSchema(user);
    const stageKeys = Object.keys(ROADMAP_LESSONS);
    const completedStages = [];
    const inProgressStages = [];
    const lessons = {};

    for (const key of stageKeys) {
      const lp = state.roadmapLessons[key] || null;
      const rm = user?.roadmap?.[key] || null;
      const isCompleted = Boolean(lp?.completed || rm?.completedLesson || rm?.passedTest);
      const hasPartial = Boolean(
        !isCompleted &&
        lp &&
        (lp.visitedSections.length > 0 || Object.keys(lp.quizAnswers).length > 0 || lp.scrollTop > 0)
      );

      if (isCompleted) {
        completedStages.push(key);
      } else if (hasPartial) {
        inProgressStages.push(key);
      }

      lessons[key] = {
        stageKey: key,
        title: ROADMAP_LESSONS[key]?.title || key,
        badge: ROADMAP_LESSONS[key]?.badge || key,
        completed: isCompleted,
        inProgress: hasPartial,
        visitedSections: lp ? [...lp.visitedSections] : [],
        activeSectionIndex: lp ? lp.activeSectionIndex : 0,
        scrollTop: lp ? lp.scrollTop : 0,
        quizAnswersCount: lp ? Object.keys(lp.quizAnswers).length : 0,
        updatedAt: lp ? lp.updatedAt : null
      };
    }

    return {
      totalCount: stageKeys.length,
      completedCount: completedStages.length,
      inProgressCount: inProgressStages.length,
      completedStages,
      inProgressStages,
      lessons
    };
  }

  markVocabLearned(vocabId) {
    const state = this.getState();
    if (typeof vocabId !== "string" || !vocabId.trim()) {
      return state.vocab.learnedIds;
    }
    if (!state.vocab.learnedIds.includes(vocabId)) {
      state.vocab.learnedIds.push(vocabId);
    }
    state.vocab.lastVocabId = vocabId;
    this._save();
    return state.vocab.learnedIds;
  }

  saveVocabState(patch = {}) {
    const state = this.getState();
    const p = isPlainObject(patch) ? patch : {};
    if (typeof p.query === "string") state.vocab.query = p.query;
    if (typeof p.level === "string") state.vocab.level = p.level;
    if (typeof p.category === "string") state.vocab.category = p.category;
    if (typeof p.studyMode === "string") state.vocab.studyMode = p.studyMode;
    if (p.lastVocabId === null || (typeof p.lastVocabId === "string" && p.lastVocabId)) {
      state.vocab.lastVocabId = p.lastVocabId;
    }
    if (Array.isArray(p.learnedIds)) {
      state.vocab.learnedIds = dedupeStrings(p.learnedIds);
    }
    this._save();
    return state.vocab;
  }

  saveSRSState(patch = {}) {
    const state = this.getState();
    const p = isPlainObject(patch) ? patch : {};
    if (p.currentCardId === null || (typeof p.currentCardId === "string" && p.currentCardId)) {
      state.srs.currentCardId = p.currentCardId;
    }
    if (typeof p.recallMode === "string") state.srs.recallMode = p.recallMode;
    if (typeof p.isFlipped === "boolean") state.srs.isFlipped = p.isFlipped;
    if (Array.isArray(p.sessionReviewedIds)) {
      state.srs.sessionReviewedIds = dedupeStrings(p.sessionReviewedIds);
    }
    this._save();
    return state.srs;
  }

  saveWritingState(patch = {}) {
    const state = this.getState();
    const p = isPlainObject(patch) ? patch : {};
    if (typeof p.char === "string" && p.char) state.writing.char = p.char;
    if (typeof p.mode === "string") state.writing.mode = p.mode;
    if (typeof p.penType === "string") state.writing.penType = p.penType;
    if (typeof p.inkColor === "string") state.writing.inkColor = p.inkColor;
    if (typeof p.fontStyle === "string") state.writing.fontStyle = p.fontStyle;
    if (typeof p.gridType === "string") state.writing.gridType = p.gridType;
    if (typeof p.pencilOnly === "boolean") state.writing.pencilOnly = p.pencilOnly;
    if (typeof p.showGhost === "boolean") state.writing.showGhost = p.showGhost;
    if (typeof p.levelFilter === "string") state.writing.levelFilter = p.levelFilter;
    if (isPlainObject(p.practicedChars)) {
      for (const [ch, stats] of Object.entries(p.practicedChars)) {
        if (typeof ch === "string" && ch && isPlainObject(stats)) {
          const prev = state.writing.practicedChars[ch] || { count: 0, lastPracticedAt: null, quizMistakes: 0 };
          state.writing.practicedChars[ch] = {
            count: typeof stats.count === "number" && Number.isFinite(stats.count) ? stats.count : prev.count,
            lastPracticedAt: typeof stats.lastPracticedAt === "string" ? stats.lastPracticedAt : prev.lastPracticedAt,
            quizMistakes:
              typeof stats.quizMistakes === "number" && Number.isFinite(stats.quizMistakes)
                ? stats.quizMistakes
                : prev.quizMistakes
          };
        }
      }
    }
    this._save();
    return state.writing;
  }

  _getWritingHistoryKey() {
    const user = this._getActiveUser();
    if (!user || typeof user.id !== "string" || !user.id) return null;
    return `${WRITING_HISTORY_PREFIX}${user.id}`;
  }

  getWritingHistory() {
    const key = this._getWritingHistoryKey();
    if (!key || !this.storage || typeof this.storage.getItem !== "function") {
      return [];
    }
    try {
      const raw = this.storage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_WRITING_HISTORY) : [];
    } catch (e) {
      return [];
    }
  }

  recordWritingPractice(char, options = {}) {
    if (typeof char !== "string" || !char.trim()) return null;
    const opts = isPlainObject(options) ? options : {};
    const { quizMistakes, thumbDataUrl = null, strokes = null } = opts;

    const state = this.getState();
    const nowIso = new Date().toISOString();
    const prev = state.writing.practicedChars[char] || { count: 0, lastPracticedAt: null, quizMistakes: 0 };

    state.writing.char = char;
    state.writing.practicedChars[char] = {
      count: prev.count + 1,
      lastPracticedAt: nowIso,
      quizMistakes:
        typeof quizMistakes === "number" && Number.isFinite(quizMistakes) && quizMistakes >= 0
          ? quizMistakes
          : prev.quizMistakes
    };

    const historyKey = this._getWritingHistoryKey();
    if (typeof thumbDataUrl === "string" && thumbDataUrl.length > 0 && historyKey && this.storage && typeof this.storage.setItem === "function") {
      const currentHistory = this.getWritingHistory();
      const entry = {
        char,
        dataUrl: thumbDataUrl,
        strokes: typeof strokes === "number" && Number.isFinite(strokes) ? strokes : null,
        quizMistakes:
          typeof quizMistakes === "number" && Number.isFinite(quizMistakes) && quizMistakes >= 0
            ? quizMistakes
            : 0,
        practicedAt: nowIso
      };
      const nextHistory = [entry, ...currentHistory].slice(0, MAX_WRITING_HISTORY);
      try {
        this.storage.setItem(historyKey, JSON.stringify(nextHistory));
      } catch (e) {
        // Guard storage quota errors cleanly
      }
    }

    this._save();
    return {
      charStats: state.writing.practicedChars[char],
      history: this.getWritingHistory()
    };
  }

  saveSpeechState(patch = {}) {
    const state = this.getState();
    const p = isPlainObject(patch) ? patch : {};
    if (typeof p.mode === "string") state.speech.mode = p.mode;
    if (p.targetWordId === null || (typeof p.targetWordId === "string" && p.targetWordId)) {
      state.speech.targetWordId = p.targetWordId;
    }
    if (typeof p.targetIndex === "number" && Number.isFinite(p.targetIndex) && p.targetIndex >= 0) {
      state.speech.targetIndex = Math.floor(p.targetIndex);
    }
    if (typeof p.speechRate === "number" && Number.isFinite(p.speechRate) && p.speechRate > 0) {
      state.speech.speechRate = p.speechRate;
    }
    if (Array.isArray(p.practicedIds)) {
      state.speech.practicedIds = dedupeStrings(p.practicedIds);
    }
    if (isPlainObject(p.toneDrillState)) {
      const t = p.toneDrillState;
      const cur = state.speech.toneDrillState;
      state.speech.toneDrillState = {
        setIndex: typeof t.setIndex === "number" && Number.isFinite(t.setIndex) && t.setIndex >= 0 ? Math.floor(t.setIndex) : cur.setIndex,
        targetIndex: typeof t.targetIndex === "number" && Number.isFinite(t.targetIndex) && t.targetIndex >= 0 ? Math.floor(t.targetIndex) : cur.targetIndex,
        correct: typeof t.correct === "number" && Number.isFinite(t.correct) && t.correct >= 0 ? Math.floor(t.correct) : cur.correct,
        total: typeof t.total === "number" && Number.isFinite(t.total) && t.total >= 0 ? Math.floor(t.total) : cur.total,
        answered: typeof t.answered === "boolean" ? t.answered : cur.answered
      };
    }
    this._save();
    return state.speech;
  }

  markSpeechPracticed(wordId, similarity) {
    const state = this.getState();
    if (typeof wordId !== "string" || !wordId.trim()) {
      return state.speech;
    }
    if (!state.speech.practicedIds.includes(wordId)) {
      state.speech.practicedIds.push(wordId);
    }
    state.speech.targetWordId = wordId;
    this._save();
    return {
      practicedIds: state.speech.practicedIds,
      wordId,
      similarity: typeof similarity === "number" && Number.isFinite(similarity) ? similarity : null
    };
  }

  saveExamDraft(draft) {
    if (!isPlainObject(draft) || typeof draft.examId !== "string" || !draft.examId.trim()) {
      return null;
    }
    const state = this.getState();
    state.examDraft = normalizeExamDraft({
      ...draft,
      startedAt: draft.startedAt || state.examDraft?.startedAt || new Date().toISOString(),
      updatedAt: draft.updatedAt || new Date().toISOString()
    });
    this._save();
    return state.examDraft;
  }

  clearExamDraft() {
    const state = this.getState();
    state.examDraft = null;
    this._save();
    return null;
  }

  getExamDraft() {
    return this.getState().examDraft || null;
  }

  getOverallResumeSummary() {
    const state = this.getState();
    const lessonSummary = this.getLearnedLessonsSummary();
    const learnedLessonsCount = lessonSummary.completedCount;
    const totalLessonsCount = lessonSummary.totalCount;
    const learnedVocabCount = state.vocab.learnedIds.length;
    const practicedWritingCount = Object.keys(state.writing.practicedChars).length;
    const resumePoint = state.resumePoint || null;

    const hasResume = Boolean(
      resumePoint ||
      state.examDraft ||
      lessonSummary.inProgressCount > 0 ||
      learnedLessonsCount > 0 ||
      learnedVocabCount > 0 ||
      practicedWritingCount > 0 ||
      state.srs.currentCardId ||
      (state.lastActiveTab && state.lastActiveTab !== "tabRoadmap")
    );

    return {
      hasResume,
      resumePoint,
      learnedLessonsCount,
      totalLessonsCount,
      learnedVocabCount,
      practicedWritingCount
    };
  }
}

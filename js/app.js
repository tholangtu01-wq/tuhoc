/**
 * tiengtrungdema - Main Application Controller
 * Nền tảng Tự Học Tiếng Trung Cá Nhân Hóa & Lộ Trình Nâng Cấp Tự Động (Checkpoint Exams)
 */

import { VOCABULARY_DATA, RADICALS_DATA, HANZI_CHAR_DETAILS } from "./data/vocabulary.js";
import { EXAM_SUITES } from "./data/exams.js";
import { UserManager, LEVEL_LABELS, TARGET_LABELS, VALID_AVATARS, DEFAULT_AVATAR } from "./modules/userManager.js";
import { LearningProgressStore } from "./modules/progressStore.js";
import { SRSEngine } from "./modules/srs.js";
import { HanziWritingCanvas } from "./modules/writingCanvas.js";
import { SpeechEngine, TONE_DRILL_SETS } from "./modules/speechEngine.js";
import { ExamRoom } from "./modules/examRoom.js";
import { ROADMAP_LESSONS, USER_GUIDE_DATA } from "./data/roadmapLessons.js";

class AppController {
  constructor() {
    this.userManager = new UserManager();
    this.progressStore = new LearningProgressStore(this.userManager);
    this.srs = new SRSEngine(VOCABULARY_DATA, this.userManager);
    this.speech = new SpeechEngine();
    this.activeExam = null;
    this.currentDueCards = [];
    this.currentCardIndex = 0;
    this.speechTargetIndex = 0;
    this.selectedAvatar = DEFAULT_AVATAR;
    this.isEditingProfile = false;
    this.currentLessonStage = "stage1";
    this.currentLessonSectionIndex = 0;
    this.srsRecallMode = "recognition";
    this.writingMode = "freehand";
    this.hanziWriterInstance = null;
    this.writingPracticeHistory = [];
    this.lastWritingQuizMistakes = 0;
    this.toneDrillState = { setIndex: 0, targetIndex: 0, correct: 0, total: 0, answered: false };
    this.isRestoring = false;
    this._restoringLessonScroll = false;
    this._suppressLessonScrollUntil = 0;
    this._lessonScrollTimer = null;
    this._writingResizeTimer = null;

    this.initDOM();
    this.initTheme();
    this.initUserSystem();
    this.initTabs();
    this.initRoadmapTab();
    this.initVocabTab();
    this.initSRSTab();
    this.initWritingTab();
    this.initSpeechTab();
    this.initExamTab();
    this.initProfileTab();
    this.initLessonRunner();
    this.initUserGuide();
    this.initMobileBottomNav();
    this.initKeyboardShortcuts();
    this.initTeacherPortal();

    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", () => {
        this.flushPendingProgress();
      });
    }

    this.updateUserUI();
    this.restoreUserSession();
  }

  normalizeAvatar(avatar) {
    return (typeof avatar === "string" && VALID_AVATARS.includes(avatar)) ? avatar : DEFAULT_AVATAR;
  }

  updateResumePointSafe(descriptor) {
    if (this.isRestoring) return;
    this.progressStore.setResumePoint(descriptor);
    this.renderResumeCard();
  }

  stopActiveRuntimeTasks() {
    if (this.activeExam) {
      try { this.activeExam.stop(); } catch (_) {}
      this.activeExam = null;
    }
    const examResultView = document.getElementById("examResultView");
    const examActiveView = document.getElementById("examActiveView");
    const examSelectView = document.getElementById("examSelectView");
    if (examResultView) examResultView.style.display = "none";
    if (examActiveView) examActiveView.style.display = "none";
    if (examSelectView) examSelectView.style.display = "block";

    const lessonModal = document.getElementById("roadmapLessonModal");
    if (lessonModal) lessonModal.style.display = "none";

    if (this.hanziWriterInstance) {
      try { this.hanziWriterInstance.cancelQuiz(); } catch (_) {}
      this.hanziWriterInstance = null;
    }
    const targetEl = document.getElementById("hanziWriterTarget");
    if (targetEl) {
      targetEl.style.display = "none";
      targetEl.innerHTML = "";
    }
  }

  flushPendingProgress() {
    const modal = document.getElementById("roadmapLessonModal");
    const bodyEl = document.getElementById("lessonModalBody");
    if (modal && modal.style.display !== "none" && bodyEl && this.currentLessonStage) {
      const scrollTop = bodyEl.scrollTop || 0;
      const saved = this.progressStore.saveLessonProgress(this.currentLessonStage, {
        scrollTop,
        activeSectionIndex: this.currentLessonSectionIndex || 0
      });
      const existingResume = this.progressStore.getResumePoint();
      if (existingResume && existingResume.module === "roadmapLesson" && existingResume.targetId === this.currentLessonStage) {
        this.progressStore.setResumePoint({
          ...existingResume,
          subState: {
            ...(existingResume.subState || {}),
            isOpen: true,
            activeSectionIndex: saved?.activeSectionIndex ?? (this.currentLessonSectionIndex || 0),
            scrollTop
          }
        });
      }
    }

    if (this.activeExam && !this.activeExam.isSubmitted && this.activeExam.exam?.id) {
      this.progressStore.saveExamDraft({
        examId: this.activeExam.exam.id,
        answers: { ...this.activeExam.answers },
        timeRemaining: this.activeExam.timeRemaining
      });
    }
  }

  restoreUserSession() {
    if (!this.userManager.currentUser) return;
    this.isRestoring = true;
    try {
      this.progressStore.ensureSchema(this.userManager.currentUser);
      this.restoreVocabState();
      this.restoreSRSState();
      this.restoreWritingState();
      this.restoreSpeechState();
      this.renderRoadmap();
      this.renderProfile();
    } finally {
      this.isRestoring = false;
    }
  }

  showToast(message) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  initDOM() {
    document.getElementById("brandLogoBtn")?.addEventListener("click", () => {
      this.switchTab("tabRoadmap");
    });

    document.getElementById("btnQuickReviewFromRoadmap")?.addEventListener("click", () => {
      this.switchTab("tabSRS");
    });

    document.getElementById("btnHeroUserGuide")?.addEventListener("click", () => {
      const modal = document.getElementById("userGuideModal");
      if (modal) modal.style.display = "flex";
      this.renderUserGuideContent("roadmap");
    });

    document.getElementById("btnOpenUserGuide")?.addEventListener("click", () => {
      const modal = document.getElementById("userGuideModal");
      if (modal) modal.style.display = "flex";
      this.renderUserGuideContent("roadmap");
    });
  }

  initTheme() {
    const btn = document.getElementById("btnToggleTheme");
    const currentTheme = localStorage.getItem("tiengtrungdema_theme") || "light";
    document.documentElement.setAttribute("data-theme", currentTheme);

    if (btn) {
      btn.addEventListener("click", () => {
        const theme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("tiengtrungdema_theme", theme);
        this.showToast(`Đã chuyển sang giao diện ${theme === "dark" ? "Tối" : "Sáng"}`);
      });
    }
  }

  // ========================== USER PROFILE SYSTEM ==========================
  initUserSystem() {
    const onboardingModal = document.getElementById("onboardingModal");
    const userSwitchModal = document.getElementById("userSwitchModal");

    document.querySelectorAll(".avatar-choice-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".avatar-choice-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        this.selectedAvatar = btn.getAttribute("data-avatar");
      });
    });

    const currentLevelSelect = document.getElementById("inputCurrentLevel");
    const targetLevelSelect = document.getElementById("inputTargetLevel");

    const levelRankMap = {
      level_0: 0,
      level_hsk1: 1,
      level_hsk2: 2,
      level_hsk3: 3,
      level_hsk4: 4,
      level_hsk5: 5,
      level_hsk6: 6,
      level_academic: 7
    };

    const targetRankMap = {
      target_hsk1: 1,
      target_hsk2: 2,
      target_hsk3: 3,
      target_hsk4: 4,
      target_hsk5: 5,
      target_hsk6: 6,
      target_academic: 7
    };

    const nextTargetMap = {
      level_0: "target_hsk2",
      level_hsk1: "target_hsk2",
      level_hsk2: "target_hsk3",
      level_hsk3: "target_hsk4",
      level_hsk4: "target_hsk5",
      level_hsk5: "target_hsk6",
      level_hsk6: "target_academic",
      level_academic: "target_academic"
    };

    this.syncLevelOptions = () => {
      if (!currentLevelSelect || !targetLevelSelect) return;
      const curVal = currentLevelSelect.value;
      const curRank = levelRankMap[curVal] ?? 0;
      const curTgtVal = targetLevelSelect.value;
      const curTgtRank = targetRankMap[curTgtVal] ?? 2;

      // Cập nhật trạng thái các lựa chọn mục tiêu
      Array.from(targetLevelSelect.options).forEach(opt => {
        const optRank = targetRankMap[opt.value] ?? 1;
        const cleanText = opt.text.replace(" (Đã đạt)", "").replace(" (\u2713 Đã đạt)", "");
        if (optRank <= curRank && optRank < 7) {
          opt.disabled = true;
          opt.text = cleanText + " (Đã đạt)";
        } else {
          opt.disabled = false;
          opt.text = cleanText;
        }
      });

      // Nếu mục tiêu hiện tại thấp hơn hoặc bằng trình độ hiện tại, tự động chuyển lên mục tiêu tiếp theo hợp lý
      if (curTgtRank <= curRank) {
        targetLevelSelect.value = nextTargetMap[curVal] || "target_academic";
      }
    };

    if (currentLevelSelect) {
      currentLevelSelect.addEventListener("change", () => {
        this.syncLevelOptions();
      });
    }

    const onboardingForm = document.getElementById("onboardingForm");
    if (onboardingForm) {
      onboardingForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameInput = document.getElementById("inputUserName");

        const name = (nameInput?.value || "").trim() || "Học Viên";
        const currentLevel = currentLevelSelect?.value || "level_0";
        const targetLevel = targetLevelSelect?.value || "target_hsk2";

        this.stopActiveRuntimeTasks();
        const isEdit = Boolean(this.isEditingProfile);
        const user = isEdit
          ? this.userManager.updateCurrentProfile(name, currentLevel, targetLevel, this.normalizeAvatar(this.selectedAvatar))
          : this.userManager.createUser(name, currentLevel, targetLevel, this.normalizeAvatar(this.selectedAvatar));
        this.isEditingProfile = false;
        this.progressStore.ensureSchema(user);
        localStorage.setItem("tiengtrungdema_has_onboarded", "true");
        if (onboardingModal) onboardingModal.style.display = "none";

        const curText = LEVEL_LABELS[user.currentLevel] || user.currentLevel;
        const tgtText = TARGET_LABELS[user.targetLevel] || user.targetLevel;
        this.showToast(isEdit
          ? `Đã cập nhật hồ sơ ${user.name} (${curText} -> ${tgtText}).`
          : `Chào mừng ${user.name}! Lộ trình từ [${curText}] tới [${tgtText}] đã sẵn sàng.`);
        this.updateUserUI();
        this.restoreUserSession();
        this.switchTab(isEdit ? "tabProfile" : "tabRoadmap");
      });
    }

    document.getElementById("btnOpenUserSwitch")?.addEventListener("click", () => {
      this.openUserSwitchModal();
    });

    document.getElementById("btnSwitchUserFromProfile")?.addEventListener("click", () => {
      this.openUserSwitchModal();
    });

    document.getElementById("btnEditUserProfile")?.addEventListener("click", () => {
      this.openOnboardingModal(true);
    });

    document.getElementById("btnCloseUserSwitchModal")?.addEventListener("click", () => {
      userSwitchModal.style.display = "none";
    });

    document.getElementById("btnAddNewUserFromModal")?.addEventListener("click", () => {
      userSwitchModal.style.display = "none";
      this.openOnboardingModal(false);
    });

    document.getElementById("btnCreateNewUserFromSidebar")?.addEventListener("click", () => {
      this.openOnboardingModal(false);
    });

    // Tự động mở hộp thoại thiết lập cho học viên lần đầu tiên ghé thăm (không che nếu đã có tiến trình học)
    const hasOnboarded = localStorage.getItem("tiengtrungdema_has_onboarded");
    const resumeSummary = this.progressStore.getOverallResumeSummary();
    if (!resumeSummary.hasResume && (!hasOnboarded || (this.userManager.currentUser && this.userManager.currentUser.name === "Học Viên" && this.userManager.currentUser.examHistory.length === 0))) {
      this.openOnboardingModal(false);
    }
  }

  openOnboardingModal(isEditing = false) {
    this.isEditingProfile = Boolean(isEditing);
    const modal = document.getElementById("onboardingModal");
    if (!modal) return;
    const nameInput = document.getElementById("inputUserName");
    const currentLevelSelect = document.getElementById("inputCurrentLevel");
    const targetLevelSelect = document.getElementById("inputTargetLevel");

    if (this.userManager.currentUser) {
      if (nameInput) nameInput.value = isEditing ? this.userManager.currentUser.name : (this.userManager.currentUser.name === "Học Viên" ? "" : this.userManager.currentUser.name);
      if (currentLevelSelect && this.userManager.currentUser.currentLevel) {
        currentLevelSelect.value = this.userManager.currentUser.currentLevel;
      }
      if (targetLevelSelect && this.userManager.currentUser.targetLevel) {
        targetLevelSelect.value = this.userManager.currentUser.targetLevel;
      }
      this.selectedAvatar = this.normalizeAvatar(this.userManager.currentUser.avatar);
    } else {
      this.selectedAvatar = DEFAULT_AVATAR;
    }

    // Cập nhật trạng thái hiển thị của các nút ấn triện Hán tự
    document.querySelectorAll(".avatar-choice-btn").forEach(btn => {
      if (btn.getAttribute("data-avatar") === this.selectedAvatar) {
        btn.classList.add("selected");
      } else {
        btn.classList.remove("selected");
      }
    });

    if (typeof this.syncLevelOptions === "function") {
      this.syncLevelOptions();
    }
    modal.style.display = "flex";
  }

  openUserSwitchModal() {
    const modal = document.getElementById("userSwitchModal");
    const list = document.getElementById("userSwitchModalList");
    if (!modal || !list) return;

    list.innerHTML = this.userManager.users.map(u => {
      const isActive = u.id === this.userManager.currentUserId;
      const curTxt = LEVEL_LABELS[u.currentLevel] || u.currentLevel;
      const tgtTxt = TARGET_LABELS[u.targetLevel] || u.targetLevel;
      const sealAvatar = this.normalizeAvatar(u.avatar);
      return `
        <div class="user-switch-card ${isActive ? 'active' : ''}" data-uid="${u.id}">
          <div style="display: flex; align-items: center; gap: 12px;">
            <div class="user-avatar-circle kaiti-font" style="width: 42px; height: 42px; font-size: 1.35rem;">${sealAvatar}</div>
            <div>
              <div style="font-weight: 800; font-size: 0.95rem;">${u.name} ${isActive ? '<span class="badge-tag badge-hsk" style="font-size: 0.65rem;">ĐANG CHỌN</span>' : ''}</div>
              <div style="font-size: 0.75rem; color: var(--ink-muted);">${curTxt} -> ${tgtTxt} | ${u.xp} XP</div>
            </div>
          </div>
          <div>
            ${!isActive ? `<button type="button" class="btn btn-secondary btn-sm btn-delete-user" data-uid="${u.id}" title="Xóa người học này" style="color: var(--danger);">Xóa</button>` : ''}
          </div>
        </div>
      `;
    }).join("");

    list.querySelectorAll(".user-switch-card").forEach(card => {
      card.addEventListener("click", (e) => {
        if (e.target.closest(".btn-delete-user")) return;
        const uid = card.getAttribute("data-uid");
        this.flushPendingProgress();
        this.stopActiveRuntimeTasks();
        this.userManager.switchUser(uid);
        this.progressStore.ensureSchema(this.userManager.currentUser);
        modal.style.display = "none";
        this.showToast(`Đã chuyển sang hồ sơ của ${this.userManager.currentUser.name}`);
        this.updateUserUI();
        this.restoreUserSession();
        this.switchTab("tabRoadmap");
      });
    });

    list.querySelectorAll(".btn-delete-user").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const uid = btn.getAttribute("data-uid");
        if (confirm("Bạn có chắc chắn muốn xóa hồ sơ học viên này không?")) {
          this.userManager.deleteUser(uid);
          this.openUserSwitchModal();
          this.updateUserUI();
        }
      });
    });

    modal.style.display = "flex";
  }

  updateUserUI() {
    const user = this.userManager.currentUser;
    if (!user) return;

    const avatarEl = document.getElementById("topbarUserAvatar");
    const nameEl = document.getElementById("topbarUserName");
    const targetEl = document.getElementById("topbarUserTarget");
    const streakEl = document.getElementById("streakCount");
    const xpEl = document.getElementById("xpCount");

    const displayAvatar = this.normalizeAvatar(user.avatar);

    if (avatarEl) avatarEl.textContent = displayAvatar;
    if (nameEl) nameEl.textContent = user.name;
    const curLevelText = LEVEL_LABELS[user.currentLevel] || "Mới bắt đầu";
    const tgtText = TARGET_LABELS[user.targetLevel] || "Học thuật";
    if (targetEl) targetEl.textContent = `${curLevelText} -> ${tgtText}`;
    if (streakEl) streakEl.textContent = user.streak;
    if (xpEl) xpEl.textContent = user.xp;

    const greetingAvatarEl = document.getElementById("roadmapGreetingAvatar");
    const greetingNameEl = document.getElementById("roadmapGreetingName");
    const targetDescEl = document.getElementById("roadmapTargetDesc");

    if (greetingAvatarEl) greetingAvatarEl.textContent = displayAvatar;
    if (greetingNameEl) greetingNameEl.textContent = `Lộ Trình Học Của ${user.name}`;
    if (targetDescEl) {
      targetDescEl.innerHTML = `
        Lộ trình học tập được thiết kế riêng biệt từ <strong>[${curLevelText}]</strong> hướng tới mục tiêu <strong>[${tgtText}]</strong>.<br>
        Hoàn thành bài tập của chặng và vượt qua bài test kiểm tra để được hệ thống tự động nâng cấp lên chặng tiếp theo!
      `;
    }

    this.renderRoadmap();
    this.renderProfile();
  }

  // ========================== TABS NAVIGATION ==========================
  initTabs() {
    const tabs = document.querySelectorAll(".tab-btn");
    tabs.forEach(btn => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-tab");
        this.switchTab(targetId);
      });
    });
  }

  switchTab(tabId) {
    document.querySelectorAll(".tab-btn").forEach(btn => {
      const isActive = btn.getAttribute("data-tab") === tabId;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive);
    });

    // Đồng bộ trạng thái active trên thanh Bottom Nav điện thoại
    document.querySelectorAll(".mobile-nav-btn").forEach(btn => {
      const bTab = btn.getAttribute("data-tab");
      btn.classList.toggle("active", bTab === tabId);
    });

    document.querySelectorAll(".tab-pane").forEach(pane => {
      pane.classList.toggle("active", pane.id === tabId);
    });

    // Cuộn nhẹ lên đầu trang khi chuyển tab trên màn hình điện thoại (< 768px)
    if (typeof window !== "undefined" && window.innerWidth <= 767) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (!this.isRestoring) {
      this.progressStore.setActiveTab(tabId);
      const state = this.progressStore.getState();
      if (tabId === "tabVocab") {
        this.updateResumePointSafe({
          tabId: "tabVocab",
          module: "vocab",
          label: "Từ Điển & Sổ Tay",
          detail: state.vocab?.query ? `Tìm: ${state.vocab.query}` : `Cấp độ: ${state.vocab?.level || "all"}`,
          targetId: state.vocab?.lastVocabId || null,
          subState: {
            query: state.vocab?.query || "",
            level: state.vocab?.level || "all",
            category: state.vocab?.category || "all",
            studyMode: state.vocab?.studyMode || "all"
          }
        });
      } else if (tabId === "tabSRS") {
        const curCard = this.getCurrentSRSCardItem();
        this.updateResumePointSafe({
          tabId: "tabSRS",
          module: "srs",
          label: curCard ? `Flashcard SRS: ${curCard.hanzi}` : "Flashcards SRS SM-2",
          detail: this.srsRecallMode === "orthography" ? "Chế độ nhớ mặt chữ" : "Chế độ đọc hiểu",
          targetId: curCard?.id || state.srs?.currentCardId || null,
          subState: { recallMode: this.srsRecallMode }
        });
      } else if (tabId === "tabWriting") {
        const ch = this.writingCanvas?.charToPractice || state.writing?.char || "研";
        this.updateResumePointSafe({
          tabId: "tabWriting",
          module: "writing",
          label: `Luyện viết chữ ${ch}`,
          detail: this.writingMode === "quiz" ? "Kiểm tra bút thuận" : "Viết theo thứ tự nét",
          targetId: ch,
          subState: { mode: this.writingMode }
        });
      } else if (tabId === "tabSpeech") {
        const activeSpeechMode = document.querySelector("#speechModeBar .subbar-btn.active")?.getAttribute("data-speech-mode") || state.speech?.mode || "production";
        const word = VOCABULARY_DATA[this.speechTargetIndex];
        this.updateResumePointSafe({
          tabId: "tabSpeech",
          module: "speech",
          label: activeSpeechMode === "tone-drill" ? "Luyện nghe 4 thanh điệu" : `Luyện phát âm: ${word?.hanzi || "Từ vựng"}`,
          detail: `Tốc độ ${this.speech.speechRate || 1.0}x`,
          targetId: word?.id || null,
          subState: { mode: activeSpeechMode, targetIndex: this.speechTargetIndex }
        });
      }
    }

    if (tabId === "tabWriting" && this.writingCanvas) {
      setTimeout(() => {
        this.writingCanvas.handleResize();
        if (this.writingMode === "quiz") {
          if (typeof window === "undefined" || typeof window.HanziWriter === "undefined") {
            this.setWritingMode("freehand");
            const quizStatus = document.getElementById("writingQuizStatus");
            if (quizStatus) {
              quizStatus.style.display = "block";
              quizStatus.textContent = "Đang ngoại tuyến hoặc chưa tải xong dữ liệu bút thuận. Chuyển về chế độ Viết Theo Thứ Tự Nét.";
            }
          } else if (!this.hanziWriterInstance) {
            this.startStrokeQuiz();
          } else {
            this.syncHanziWriterSize();
          }
        }
      }, 80);
    }
    if (tabId === "tabSRS") {
      this.updateSRSView({ preserveFlip: true, restoreCard: true });
    }
    if (tabId === "tabExam" && !this.activeExam) {
      const draft = this.progressStore.getExamDraft();
      if (draft && draft.examId) {
        const suite = EXAM_SUITES.find(s => s.id === draft.examId);
        if (suite) {
          this.startExam(suite, draft);
        }
      }
    }
    if (tabId === "tabProfile") {
      this.renderProfile();
    }
    if (tabId === "tabRoadmap") {
      this.renderRoadmap();
    }
  }

  // ========================== TAB 1: ROADMAP CÁ NHÂN HÓA ==========================
  initRoadmapTab() {
    document.getElementById("btnResumeLearning")?.addEventListener("click", () => {
      this.resumeLastPosition();
    });
    document.getElementById("btnStartZeroPinyin")?.addEventListener("click", () => {
      this.openStageLesson("stage1", { restore: false });
    });
    document.getElementById("btnStartZeroToneDrill")?.addEventListener("click", () => {
      this.switchTab("tabSpeech");
      document.querySelector('#speechModeBar .subbar-btn[data-speech-mode="tonedrill"]')?.click();
    });
    document.getElementById("btnStartZeroWriting")?.addEventListener("click", () => {
      this.switchTab("tabWriting");
      this.loadWritingCharacter("一");
    });
    this.renderRoadmap();
  }

  renderResumeCard() {
    const card = document.getElementById("resumeLearningCard");
    const titleEl = document.getElementById("resumeLearningTitle");
    const metaEl = document.getElementById("resumeLearningMeta");
    if (!card) return;

    const summary = this.progressStore.getOverallResumeSummary();
    const lessonSummary = this.progressStore.getLearnedLessonsSummary();
    const examDraft = this.progressStore.getExamDraft();

    if (!summary.hasResume) {
      card.style.display = "none";
      return;
    }

    let titleText = "Tiếp tục lộ trình học tập";
    const rp = summary.resumePoint;
    if (rp && rp.label) {
      titleText = rp.label;
    } else if (examDraft && examDraft.examId) {
      const suite = EXAM_SUITES.find(s => s.id === examDraft.examId);
      titleText = suite ? `Đang làm dở: ${suite.title}` : "Bài thi CBT đang làm dở";
    } else if (lessonSummary.inProgressStages.length > 0) {
      const firstKey = lessonSummary.inProgressStages[0];
      const l = ROADMAP_LESSONS[firstKey];
      titleText = l ? `${l.badge} - ${l.title}` : "Bài học lộ trình đang dở";
    } else if (lessonSummary.completedCount > 0) {
      titleText = `Đã hoàn thành ${lessonSummary.completedCount}/${lessonSummary.totalCount} bài học chặng`;
    }

    const metaParts = [];
    if (rp?.detail) metaParts.push(rp.detail);
    metaParts.push(`Bài học: ${summary.learnedLessonsCount}/${summary.totalLessonsCount}`);
    metaParts.push(`Từ đã xem: ${summary.learnedVocabCount}`);
    metaParts.push(`Chữ đã viết: ${summary.practicedWritingCount}`);

    if (titleEl) titleEl.textContent = titleText;
    if (metaEl) metaEl.textContent = metaParts.join(" | ");
    card.style.display = "flex";
  }

  resumeLastPosition() {
    const rp = this.progressStore.getResumePoint();
    const examDraft = this.progressStore.getExamDraft();
    const state = this.progressStore.getState();
    const lessonSummary = this.progressStore.getLearnedLessonsSummary();

    if (rp) {
      if (rp.module === "roadmapLesson") {
        this.switchTab("tabRoadmap");
        this.openStageLesson(rp.targetId || "stage1", { restore: true });
        return;
      }
      if (rp.tabId === "tabExam") {
        this.switchTab("tabExam");
        return;
      }
      if (rp.tabId === "tabVocab") {
        this.switchTab("tabVocab");
        this.restoreVocabState({ scrollToLast: true });
        return;
      }
      if (rp.tabId === "tabSRS") {
        this.switchTab("tabSRS");
        this.updateSRSView({ preserveFlip: true, restoreCard: true });
        return;
      }
      if (rp.tabId === "tabWriting") {
        this.switchTab("tabWriting");
        this.restoreWritingState();
        return;
      }
      if (rp.tabId === "tabSpeech") {
        this.switchTab("tabSpeech");
        this.restoreSpeechState();
        return;
      }
      if (rp.tabId) {
        this.switchTab(rp.tabId);
        return;
      }
    }

    if (examDraft && examDraft.examId) {
      this.switchTab("tabExam");
      return;
    }

    if (state.lastActiveTab && state.lastActiveTab !== "tabRoadmap") {
      this.switchTab(state.lastActiveTab);
      return;
    }

    if (lessonSummary.inProgressStages.length > 0) {
      this.switchTab("tabRoadmap");
      this.openStageLesson(lessonSummary.inProgressStages[0], { restore: true });
      return;
    }

    const user = this.userManager.currentUser;
    const stageKeys = Object.keys(ROADMAP_LESSONS);
    const nextUncompletedStage = stageKeys.find(
      k => user?.roadmap?.[k]?.unlocked && !user?.roadmap?.[k]?.completedLesson
    );
    const unlockedStages = stageKeys.filter(k => user?.roadmap?.[k]?.unlocked);
    const targetStage = nextUncompletedStage
      || unlockedStages[unlockedStages.length - 1]
      || stageKeys[0];
    if (targetStage && ROADMAP_LESSONS[targetStage]) {
      this.switchTab("tabRoadmap");
      this.openStageLesson(targetStage, { restore: true });
    }
  }

  renderRoadmap() {
    const user = this.userManager.currentUser;
    if (!user) return;

    this.renderDailyGoal();
    this.renderResumeCard();

    const greetingAvatarEl = document.getElementById("roadmapGreetingAvatar");
    const greetingNameEl = document.getElementById("roadmapGreetingName");
    if (greetingAvatarEl) greetingAvatarEl.textContent = this.normalizeAvatar(user.avatar);
    if (greetingNameEl) greetingNameEl.textContent = `Lộ Trình Học Của ${user.name}`;

    const stagesList = document.getElementById("roadmapStagesList");
    if (!stagesList) return;

    const lessonSummary = this.progressStore.getLearnedLessonsSummary();

    const stages = [
      { key: "stage1", badgeNum: "01", targetTab: "tabVocab", desc: "Nắm vững 4 thanh điệu, quy tắc phiên âm Pinyin và 214 Bộ thủ Hán tự nền tảng (HSK 1)." },
      { key: "stage2", badgeNum: "02", targetTab: "tabVocab", desc: "Giao tiếp hàng ngày, ngữ pháp câu chữ 是, 有/没有 và 300 từ vựng cốt lõi (HSK 2)." },
      { key: "stage3", badgeNum: "03", targetTab: "tabVocab", desc: "Đoạn văn sinh hoạt, cấu trúc so sánh 比, liên từ ghép câu và 600 từ vựng (HSK 3)." },
      { key: "stage4", badgeNum: "04", targetTab: "tabVocab", desc: "Câu chữ 把, câu bị động 被, bổ ngữ khả năng/xu hướng và thảo luận phỏng vấn (HSK 4)." },
      { key: "stage5", badgeNum: "05", targetTab: "tabVocab", desc: "Đọc báo chí, nghị luận xã hội, câu phức nhiều tầng định ngữ và từ vựng HSK 5." },
      { key: "stage6", badgeNum: "06", targetTab: "tabVocab", desc: "Thành ngữ 4 chữ kinh điển, cấu trúc câu cổ điển, biên phiên dịch lưu loát (HSK 6)." },
      { key: "stage7", badgeNum: "07", targetTab: "tabVocab", desc: "Cấu trúc luận văn khoa học IMRaD chuẩn quốc tế, bảo vệ khóa luận và thuật ngữ nghiên cứu." }
    ];

    stagesList.innerHTML = stages.map(s => {
      const stageData = user.roadmap?.[s.key] || { unlocked: false, progress: 0, name: s.key, desc: s.desc };
      const isUnlocked = stageData.unlocked;
      const progress = stageData.progress || 0;
      const isGraduated = stageData.passedTest;
      const isReadyForTest = stageData.readyForTest || progress >= 100;
      const lpInfo = lessonSummary?.lessons?.[s.key];
      const hasPartial = Boolean(lpInfo?.inProgress && !isGraduated && !isReadyForTest);
      const totalSecs = ROADMAP_LESSONS[s.key]?.sections?.length || 3;

      let badgeHtml = '';
      let actionButtonsHtml = '';

      if (isGraduated) {
        badgeHtml = `<div class="stage-checkpoint-badge" style="background: rgba(34, 197, 94, 0.15); color: var(--success);">ĐÃ TỐT NGHIỆP CHẶNG (ĐẠT TEST)</div>`;
        actionButtonsHtml = `
          <div style="display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
            <button type="button" class="btn btn-secondary btn-sm btn-learn-stage" data-stage="${s.key}">Ôn Tập Bài Học</button>
            <button type="button" class="btn btn-secondary btn-sm btn-take-checkpoint-test" data-stage="${s.key}">Thi Lại (+XP)</button>
          </div>
        `;
      } else if (isReadyForTest) {
        badgeHtml = `<div class="stage-checkpoint-badge">ĐÃ SẴN SÀNG LÀM BÀI TEST NÂNG CẤP LỘ TRÌNH</div>`;
        actionButtonsHtml = `
          <div style="display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
            <button type="button" class="btn btn-secondary btn-sm btn-learn-stage" data-stage="${s.key}">Xem Bài Học</button>
            <button type="button" class="btn btn-checkpoint-exam btn-sm btn-take-checkpoint-test" data-stage="${s.key}">Làm Bài Test Nâng Lộ Trình (+100 XP)</button>
          </div>
        `;
      } else if (isUnlocked) {
        badgeHtml = `<div style="font-size: 0.8rem; color: var(--primary); font-weight: 700; margin-bottom: 4px;">${hasPartial ? `Đang học dở (${lpInfo.visitedSections.length}/${totalSecs} mục)` : "Đang trong lộ trình học"}</div>`;
        actionButtonsHtml = `
          <button type="button" class="btn btn-primary btn-sm btn-learn-stage" data-stage="${s.key}">
            ${hasPartial ? "Tiếp Tục Bài Học (+40 XP)" : "Học Bài Học Chặng (+40 XP)"}
          </button>
        `;
      } else {
        badgeHtml = `<div style="font-size: 0.78rem; color: var(--ink-muted); margin-bottom: 4px;">Chưa mở khóa</div>`;
        actionButtonsHtml = `
          <span class="badge-tag" style="background: var(--surface-alt); color: var(--ink-muted); font-size: 0.78rem;">
            Vượt qua bài test chặng trước để mở khóa
          </span>
        `;
      }

      return `
        <div class="stage-card ${isUnlocked ? 'unlocked' : 'locked'} ${isReadyForTest && !isGraduated ? 'stage-ready' : ''}">
          <div class="stage-left">
            <div class="stage-icon-circle">${s.badgeNum}</div>
            <div class="stage-info">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <h3 style="margin: 0;">${stageData.name}</h3>
                ${badgeHtml}
              </div>
              <p style="margin-top: 4px;">${s.desc}</p>
            </div>
          </div>
          <div class="stage-right">
            <div>
              <div style="font-size: 0.8rem; font-weight: 800; color: var(--ink); text-align: right; margin-bottom: 4px;">
                ${isGraduated ? '100% Hoàn thành' : (isUnlocked ? progress + '%' : 'Chưa mở khóa')}
              </div>
              <div class="stage-progress-bar">
                <div class="stage-progress-fill" style="width: ${progress}%; background: ${isGraduated ? 'var(--success)' : ''};"></div>
              </div>
            </div>
            ${actionButtonsHtml}
          </div>
        </div>
      `;
    }).join("");

    stagesList.querySelectorAll(".btn-learn-stage").forEach(btn => {
      btn.addEventListener("click", () => {
        const stageKey = btn.getAttribute("data-stage");
        this.openStageLesson(stageKey);
      });
    });

    stagesList.querySelectorAll(".btn-take-checkpoint-test").forEach(btn => {
      btn.addEventListener("click", () => {
        const stageKey = btn.getAttribute("data-stage");
        this.startStageCheckpointExam(stageKey);
      });
    });
  }

  startStageCheckpointExam(stageKey) {
    this.switchTab("tabExam");
    const exam = EXAM_SUITES.find(e => e.stageKey === stageKey) || EXAM_SUITES[0];
    if (exam) {
      this.startExam(exam);
      this.showToast(`Bắt đầu làm bài test nâng cấp [${exam.title}]. Đạt >= 70% để mở khóa chặng tiếp theo!`);
    }
  }

  renderDailyGoal() {
    const goal = this.userManager.getDailyGoal();
    if (!goal) return;

    const fcCountEl = document.getElementById("taskProgressFlashcard");
    const wrCountEl = document.getElementById("taskProgressWriting");
    const spCountEl = document.getElementById("taskProgressSpeech");
    const badgeEl = document.getElementById("dailyGoalStatusBadge");

    const itemFc = document.getElementById("taskItemFlashcard");
    const itemWr = document.getElementById("taskItemWriting");
    const itemSp = document.getElementById("taskItemSpeech");

    if (fcCountEl) fcCountEl.textContent = `${Math.min(goal.flashcard, goal.flashcardTarget)}/${goal.flashcardTarget}`;
    if (wrCountEl) wrCountEl.textContent = `${Math.min(goal.writing, goal.writingTarget)}/${goal.writingTarget}`;
    if (spCountEl) spCountEl.textContent = `${Math.min(goal.speech, goal.speechTarget)}/${goal.speechTarget}`;

    const fcDone = goal.flashcard >= goal.flashcardTarget;
    const wrDone = goal.writing >= goal.writingTarget;
    const spDone = goal.speech >= goal.speechTarget;

    if (itemFc) itemFc.classList.toggle("completed", fcDone);
    if (itemWr) itemWr.classList.toggle("completed", wrDone);
    if (itemSp) itemSp.classList.toggle("completed", spDone);

    if (fcDone && wrDone && spDone) {
      if (badgeEl) {
        badgeEl.textContent = "ĐÃ HOÀN THÀNH (+50 XP)";
        badgeEl.className = "badge-tag badge-hsk";
      }
    } else {
      const completedCount = (fcDone ? 1 : 0) + (wrDone ? 1 : 0) + (spDone ? 1 : 0);
      if (badgeEl) {
        badgeEl.textContent = `Đang thực hiện (${completedCount}/3)`;
        badgeEl.className = "badge-tag badge-academic";
      }
    }
  }

  // ========================== TAB 2: TỪ ĐIỂN & SỔ TAY ==========================
  updateVocabPillsCount() {
    const counts = {
      all: VOCABULARY_DATA.length,
      hsk1: VOCABULARY_DATA.filter(v => v.level === "HSK 1").length,
      hsk2: VOCABULARY_DATA.filter(v => v.level === "HSK 2").length,
      hsk3: VOCABULARY_DATA.filter(v => v.level === "HSK 3").length,
      hsk4: VOCABULARY_DATA.filter(v => v.level === "HSK 4").length,
      hsk5: VOCABULARY_DATA.filter(v => v.level === "HSK 5").length,
      academic: VOCABULARY_DATA.filter(v => v.level.includes("Học thuật") || v.level.includes("HSK 6")).length,
      notebook: (this.userManager.currentUser?.notebook || []).length
    };
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setEl("countPillAll", counts.all);
    setEl("countPillHsk1", counts.hsk1);
    setEl("countPillHsk2", counts.hsk2);
    setEl("countPillHsk3", counts.hsk3);
    setEl("countPillHsk4", counts.hsk4);
    setEl("countPillHsk5", counts.hsk5);
    setEl("countPillAcademic", counts.academic);
    setEl("countPillNotebook", counts.notebook);
  }

  initVocabTab() {
    this.updateVocabPillsCount();
    const searchInput = document.getElementById("vocabSearchInput");
    const levelSelect = document.getElementById("levelFilterSelect");
    const categorySelect = document.getElementById("categoryFilterSelect");
    const pills = document.querySelectorAll("#vocabLevelPills .level-pill-btn");

    if (categorySelect) {
      const currentVal = categorySelect.value || "all";
      const uniqueCats = Array.from(new Set(VOCABULARY_DATA.map(v => v.category))).sort();
      categorySelect.innerHTML = `<option value="all">Tất cả chủ đề (${uniqueCats.length} chủ đề)</option>` +
        uniqueCats.map(cat => `<option value="${cat}">${cat}</option>`).join("");
      if (uniqueCats.includes(currentVal) || currentVal === "all") {
        categorySelect.value = currentVal;
      }
    }

    document.querySelectorAll("#vocabStudyModesBar .study-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#vocabStudyModesBar .study-mode-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const mode = btn.getAttribute("data-mode") || "all";
        this.applyVocabStudyMode(mode, { announce: true });
        this.persistVocabState({ studyMode: mode });
      });
    });

    pills.forEach(btn => {
      btn.addEventListener("click", () => {
        const lvl = btn.getAttribute("data-level") || "all";
        if (levelSelect) levelSelect.value = lvl;
        this.renderVocabFiltered();
        this.persistVocabState({ level: lvl });
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        this.renderVocabFiltered();
        this.persistVocabState({ query: searchInput.value || "" });
      });
    }
    if (levelSelect) {
      levelSelect.addEventListener("change", () => {
        this.renderVocabFiltered();
        this.persistVocabState({ level: levelSelect.value || "all" });
      });
    }
    if (categorySelect) {
      categorySelect.addEventListener("change", () => {
        this.renderVocabFiltered();
        this.persistVocabState({ category: categorySelect.value || "all" });
      });
    }

    this.renderVocabFiltered();
  }

  applyVocabStudyMode(mode, { announce = false } = {}) {
    const uiMode = mode === "full" ? "all" : (mode || "all");
    document.querySelectorAll("#vocabStudyModesBar .study-mode-btn").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-mode") === uiMode);
    });
    const grid = document.getElementById("vocabGrid");
    if (grid) {
      grid.classList.remove("mode-hide-pinyin", "mode-hide-meaning");
      if (uiMode === "hide-pinyin") {
        grid.classList.add("mode-hide-pinyin");
        if (announce) this.showToast("Chế độ Ẩn Pinyin: Bấm vào vùng mờ để tự kiểm tra cách đọc!");
      } else if (uiMode === "hide-meaning") {
        grid.classList.add("mode-hide-meaning");
        if (announce) this.showToast("Chế độ Ẩn Nghĩa: Bấm vào vùng mờ để tự kiểm tra ý nghĩa!");
      } else if (announce) {
        this.showToast("Đã hiển thị đầy đủ thông tin từ vựng");
      }
    }
  }

  persistVocabState(patch = {}) {
    if (this.isRestoring) return;
    const searchInput = document.getElementById("vocabSearchInput");
    const levelSelect = document.getElementById("levelFilterSelect");
    const categorySelect = document.getElementById("categoryFilterSelect");
    const activeModeBtn = document.querySelector("#vocabStudyModesBar .study-mode-btn.active");
    const state = this.progressStore.saveVocabState({
      query: searchInput?.value || "",
      level: levelSelect?.value || "all",
      category: categorySelect?.value || "all",
      studyMode: activeModeBtn?.getAttribute("data-mode") || "all",
      ...patch
    });
    const activeTab = document.querySelector(".tab-pane.active")?.id;
    if (activeTab === "tabVocab") {
      this.updateResumePointSafe({
        tabId: "tabVocab",
        module: "vocab",
        label: "Từ Điển & Sổ Tay",
        detail: state.query ? `Tìm: ${state.query}` : `Cấp độ: ${state.level}`,
        targetId: state.lastVocabId || null,
        subState: {
          query: state.query,
          level: state.level,
          category: state.category,
          studyMode: state.studyMode
        }
      });
    }
  }

  restoreVocabState({ scrollToLast = false } = {}) {
    const v = this.progressStore.getState().vocab;
    const searchInput = document.getElementById("vocabSearchInput");
    const levelSelect = document.getElementById("levelFilterSelect");
    const categorySelect = document.getElementById("categoryFilterSelect");

    if (searchInput) searchInput.value = v.query || "";
    if (levelSelect) levelSelect.value = v.level || "all";
    if (categorySelect) {
      const hasCat = Array.from(categorySelect.options).some(o => o.value === v.category);
      categorySelect.value = hasCat ? v.category : "all";
    }
    this.applyVocabStudyMode(v.studyMode || "all", { announce: false });
    this.renderVocabFiltered();

    if (scrollToLast && v.lastVocabId) {
      requestAnimationFrame(() => {
        const card = document.querySelector(`#vocabGrid .vocab-card[data-id="${v.lastVocabId}"]`);
        card?.scrollIntoView({ block: "center" });
      });
    }
  }

  renderVocabFiltered() {
    this.updateVocabPillsCount();
    const searchInput = document.getElementById("vocabSearchInput");
    const levelSelect = document.getElementById("levelFilterSelect");
    const categorySelect = document.getElementById("categoryFilterSelect");
    const pills = document.querySelectorAll("#vocabLevelPills .level-pill-btn");

    const q = (searchInput?.value || "").trim().toLowerCase();
    const level = levelSelect?.value || "all";
    const cat = categorySelect?.value || "all";
    const notebookIds = this.userManager.currentUser?.notebook || [];

    pills.forEach(btn => {
      const pLevel = btn.getAttribute("data-level");
      btn.classList.toggle("active", pLevel === level);
    });

    const filtered = VOCABULARY_DATA.filter(item => {
      const matchQuery = !q ||
        item.hanzi.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        item.hanViet.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q);

      const matchCat = cat === "all" || item.category === cat;

      let matchLevel = true;
      if (level === "notebook") matchLevel = notebookIds.includes(item.id);
      else if (level === "academic") matchLevel = item.level.includes("Học thuật") || item.level.includes("HSK 6");
      else if (level === "hsk1") matchLevel = item.level.includes("HSK 1");
      else if (level === "hsk2") matchLevel = item.level.includes("HSK 2");
      else if (level === "hsk3") matchLevel = item.level.includes("HSK 3");
      else if (level === "hsk4") matchLevel = item.level.includes("HSK 4");
      else if (level === "hsk5") matchLevel = item.level.includes("HSK 5");
      else if (level === "hsk6") matchLevel = item.level.includes("HSK 6");

      return matchQuery && matchCat && matchLevel;
    });

    this.renderVocabGrid(filtered);
  }

  renderVocabGrid(items) {
    const grid = document.getElementById("vocabGrid");
    if (!grid) return;

    if (items.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 48px; color: var(--ink-muted);">
          Không tìm thấy từ vựng học thuật nào phù hợp với bộ lọc hiện tại.
        </div>
      `;
      return;
    }

    const notebook = this.userManager.currentUser?.notebook || [];

    grid.innerHTML = items.map(item => {
      const inNotebook = notebook.includes(item.id);
      const charsHtml = Array.from(item.hanzi).map(ch =>
        `<span class="vocab-char-link" data-char="${ch}" title="Bấm vào chữ '${ch}' để chuyển sang bảng tập viết">${ch}</span>`
      ).join("");
      return `
        <div class="vocab-card" data-id="${item.id}">
          <div>
            <div class="vocab-card-header">
              <div>
                <div class="hanzi-main hanzi-font">${charsHtml}</div>
                <div style="font-size: 0.8rem; color: var(--ink-muted);">Phồn thể: ${item.traditional}</div>
              </div>
              <div class="hanzi-badges">
                <button type="button" class="btn btn-secondary btn-sm btn-toggle-notebook" data-id="${item.id}" title="${inNotebook ? 'Bỏ lưu' : 'Lưu vào sổ tay cá nhân'}">
                  ${inNotebook ? 'Đã Lưu' : 'Lưu Sổ Tay'}
                </button>
                <span class="badge-tag ${item.level.includes('Học thuật') ? 'badge-academic' : 'badge-hsk'}">${item.level}</span>
              </div>
            </div>

            <div class="pinyin-line">
              <span>${item.pinyin}</span>
              <span class="hanviet-pill">${item.hanViet}</span>
            </div>

            <div class="meaning-text">
              <strong>[${item.partOfSpeech}]</strong> ${item.meaning}
            </div>

            <div class="vocab-meta-box">
              <div><strong>Bộ thủ:</strong> ${item.radical} (${item.strokeCount} nét)</div>
              <div style="margin-top: 4px;"><strong>Chiết tự:</strong> ${item.etymology}</div>
            </div>

            <div class="example-box">
              <div class="example-zh hanzi-font">${item.exampleZh}</div>
              <div class="example-py">${item.examplePinyin}</div>
              <div class="example-vi">${item.exampleVi}</div>
            </div>
          </div>

          <div class="card-action-bar">
            <button type="button" class="btn btn-secondary btn-sm btn-speak" data-text="${item.hanzi}" title="Nghe phát âm chuẩn">
              Nghe
            </button>
            <button type="button" class="btn btn-secondary btn-sm btn-goto-write" data-char="${item.hanzi[0]}" title="Tập viết chữ này">
              Tập Viết
            </button>
            <button type="button" class="btn btn-secondary btn-sm btn-goto-speech" data-id="${item.id}" title="Luyện đọc giọng nói">
              Luyện Đọc
            </button>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll(".vocab-char-link").forEach(span => {
      span.addEventListener("click", () => {
        const ch = span.getAttribute("data-char");
        const cardId = span.closest(".vocab-card")?.getAttribute("data-id");
        if (cardId) {
          this.progressStore.markVocabLearned(cardId);
        }
        this.switchTab("tabWriting");
        this.loadWritingCharacter(ch);
      });
    });

    // Bấm vào vùng mờ để lật mở nhanh Pinyin hoặc Nghĩa (Flash-Quiz Mode)
    grid.querySelectorAll(".pinyin-line span:first-child, .meaning-text").forEach(el => {
      el.addEventListener("click", () => {
        el.classList.toggle("revealed");
        const cardId = el.closest(".vocab-card")?.getAttribute("data-id");
        if (cardId) {
          this.progressStore.markVocabLearned(cardId);
          this.persistVocabState({ lastVocabId: cardId });
        }
      });
    });

    grid.querySelectorAll(".btn-toggle-notebook").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const added = this.userManager.toggleNotebook(id);
        this.progressStore.markVocabLearned(id);
        this.persistVocabState({ lastVocabId: id });
        this.showToast(added ? "Đã lưu từ vào Sổ tay cá nhân (+5 XP)" : "Đã bỏ lưu khỏi Sổ tay");
        this.updateUserUI();
        this.renderVocabFiltered();
      });
    });

    grid.querySelectorAll(".btn-speak").forEach(btn => {
      btn.addEventListener("click", () => {
        const text = btn.getAttribute("data-text");
        const cardId = btn.closest(".vocab-card")?.getAttribute("data-id");
        if (cardId) {
          this.progressStore.markVocabLearned(cardId);
          this.persistVocabState({ lastVocabId: cardId });
        }
        this.speech.speak(
          text,
          () => { btn.textContent = "Đang phát..."; },
          () => { btn.textContent = "Nghe"; }
        );
      });
    });

    grid.querySelectorAll(".btn-goto-write").forEach(btn => {
      btn.addEventListener("click", () => {
        const char = btn.getAttribute("data-char");
        const cardId = btn.closest(".vocab-card")?.getAttribute("data-id");
        if (cardId) {
          this.progressStore.markVocabLearned(cardId);
        }
        this.switchTab("tabWriting");
        this.loadWritingCharacter(char);
      });
    });

    grid.querySelectorAll(".btn-goto-speech").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        this.progressStore.markVocabLearned(id);
        const idx = VOCABULARY_DATA.findIndex(v => v.id === id);
        if (idx !== -1) {
          this.speechTargetIndex = idx;
          this.progressStore.saveSpeechState({ targetIndex: idx, targetWordId: id });
          this.switchTab("tabSpeech");
          this.renderSpeechTarget();
        }
      });
    });
  }

  // ========================== TAB 3: FLASHCARDS SRS SM-2 ==========================
  initSRSTab() {
    const wrap = document.getElementById("flashcardWrap");
    if (wrap) {
      wrap.addEventListener("click", () => {
        wrap.classList.toggle("flipped");
        const flipped = wrap.classList.contains("flipped");
        const item = this.getCurrentSRSCardItem();
        if (!this.isRestoring) {
          this.progressStore.saveSRSState({
            currentCardId: item?.id || null,
            isFlipped: flipped
          });
          this.updateResumePointSafe({
            tabId: "tabSRS",
            module: "srs",
            label: item ? `Flashcard SRS: ${item.hanzi}` : "Flashcards SRS SM-2",
            detail: flipped ? "Đang xem giải nghĩa" : "Đang ôn mặt chữ",
            targetId: item?.id || null,
            subState: { recallMode: this.srsRecallMode }
          });
        }
      });
    }

    document.querySelectorAll("#srsRecallModeBar .subbar-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#srsRecallModeBar .subbar-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.srsRecallMode = btn.getAttribute("data-srs-mode") || "recognition";
        if (!this.isRestoring) {
          this.progressStore.saveSRSState({ recallMode: this.srsRecallMode });
        }
        this.updateSRSView({ preserveFlip: false, restoreCard: true });
        if (!this.isRestoring) {
          const item = this.getCurrentSRSCardItem();
          this.updateResumePointSafe({
            tabId: "tabSRS",
            module: "srs",
            label: item ? `Flashcard SRS: ${item.hanzi}` : "Flashcards SRS SM-2",
            detail: this.srsRecallMode === "orthography" ? "Chế độ nhớ mặt chữ" : "Chế độ đọc hiểu",
            targetId: item?.id || null,
            subState: { recallMode: this.srsRecallMode }
          });
        }
      });
    });

    document.getElementById("btnWriteCurrentSRSWord")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const currentItem = this.getCurrentSRSCardItem();
      if (!currentItem || !currentItem.hanzi) return;
      const firstChar = currentItem.hanzi.charAt(0);
      this.switchTab("tabWriting");
      this.loadWritingCharacter(firstChar);
    });

    document.getElementById("btnSpeakCard")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const currentItem = this.getCurrentSRSCardItem();
      const btn = document.getElementById("btnSpeakCard");
      if (currentItem) {
        this.speech.speak(
          currentItem.hanzi,
          () => { if (btn) btn.textContent = "Đang đọc..."; },
          () => { if (btn) btn.textContent = "Nghe Phát Âm"; }
        );
      }
    });

    document.getElementById("btnSpeakCardExample")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const currentItem = this.getCurrentSRSCardItem();
      const btn = document.getElementById("btnSpeakCardExample");
      if (currentItem && currentItem.exampleZh) {
        this.speech.speak(
          currentItem.exampleZh,
          () => { if (btn) btn.textContent = "Đang đọc..."; },
          () => { if (btn) btn.textContent = "Nghe Câu Ví Dụ"; }
        );
      }
    });

    document.querySelectorAll(".srs-buttons-bar button").forEach(btn => {
      btn.addEventListener("click", () => {
        const rating = parseInt(btn.getAttribute("data-rating"), 10);
        this.handleSRSReview(rating);
      });
    });
  }

  restoreSRSState() {
    const s = this.progressStore.getState().srs;
    this.srsRecallMode = s.recallMode || "recognition";
    document.querySelectorAll("#srsRecallModeBar .subbar-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-srs-mode") === this.srsRecallMode);
    });
    this.updateSRSView({ preserveFlip: true, restoreCard: true });
  }

  getCurrentSRSCardItem() {
    if (this.currentDueCards.length === 0) return null;
    const item = this.currentDueCards[this.currentCardIndex % this.currentDueCards.length];
    return item || VOCABULARY_DATA[0];
  }

  updateSRSView({ preserveFlip = false, restoreCard = false } = {}) {
    const now = Date.now();
    const stats = this.srs.getStats(now);
    const totalEl = document.getElementById("srsStatTotal");
    const dueEl = document.getElementById("srsStatDue");
    const learningEl = document.getElementById("srsStatLearning");
    const masteredEl = document.getElementById("srsStatMastered");
    if (totalEl) totalEl.textContent = stats.total;
    if (dueEl) dueEl.textContent = stats.due;
    if (learningEl) learningEl.textContent = stats.learning;
    if (masteredEl) masteredEl.textContent = stats.mastered;

    this.currentDueCards = this.srs.getDueCards(now);
    if (this.currentDueCards.length === 0) {
      this.currentDueCards = VOCABULARY_DATA;
    }

    const savedSrs = this.progressStore.getState().srs;
    if (restoreCard && savedSrs?.currentCardId) {
      const foundIdx = this.currentDueCards.findIndex(c => c.id === savedSrs.currentCardId);
      this.currentCardIndex = foundIdx !== -1 ? foundIdx : 0;
    } else if (this.currentCardIndex >= this.currentDueCards.length) {
      this.currentCardIndex = 0;
    }

    const item = this.getCurrentSRSCardItem();
    if (!item) return;

    const wrap = document.getElementById("flashcardWrap");
    const shouldFlip = Boolean(preserveFlip && savedSrs?.isFlipped);
    if (wrap) wrap.classList.toggle("flipped", shouldFlip);

    if (!this.isRestoring) {
      this.progressStore.saveSRSState({
        currentCardId: item.id,
        isFlipped: shouldFlip
      });
    }

    const frontHanziEl = document.getElementById("fcFrontHanzi");
    const frontHvEl = document.getElementById("fcFrontHanViet");
    const frontPromptEl = document.getElementById("fcFrontPromptHint");

    document.getElementById("fcFrontLevel").textContent = item.level;
    if (this.srsRecallMode === "orthography") {
      if (frontHanziEl) frontHanziEl.style.display = "none";
      if (frontHvEl) frontHvEl.textContent = `${item.pinyin} (${item.hanViet})`;
      if (frontPromptEl) {
        frontPromptEl.style.display = "block";
        frontPromptEl.textContent = item.meaning;
      }
    } else {
      if (frontHanziEl) {
        frontHanziEl.style.display = "block";
        frontHanziEl.textContent = item.hanzi;
      }
      if (frontHvEl) frontHvEl.textContent = item.hanViet;
      if (frontPromptEl) frontPromptEl.style.display = "none";
    }

    const backHanziEl = document.getElementById("fcBackHanziDisplay");
    if (backHanziEl) backHanziEl.textContent = item.hanzi;

    document.getElementById("fcBackPinyin").textContent = item.pinyin;
    document.getElementById("fcBackHanViet").textContent = item.hanViet;
    document.getElementById("fcBackMeaning").textContent = item.meaning;
    document.getElementById("fcBackRadical").textContent = item.radical;
    document.getElementById("fcBackEtymology").textContent = item.etymology;
    document.getElementById("fcBackExampleZh").textContent = item.exampleZh;
    document.getElementById("fcBackExamplePy").textContent = item.examplePinyin;
    document.getElementById("fcBackExampleVi").textContent = item.exampleVi;
  }

  handleSRSReview(quality) {
    const currentItem = this.getCurrentSRSCardItem();
    if (!currentItem) return;

    const prevReviewed = this.progressStore.getState().srs?.sessionReviewedIds || [];
    this.srs.reviewCard(currentItem.id, quality);
    this.userManager.addXP(10, `Ôn tập thẻ SRS: ${currentItem.hanzi} (${currentItem.hanViet})`);

    // Ghi nhận tiến độ Mục Tiêu Học Tập Hôm Nay
    const res = this.userManager.recordDailyProgress("flashcard", 1);
    if (res?.rewardGranted) {
      this.showToast("Chúc mừng! Bạn đã hoàn thành xuất sắc Mục Tiêu Học Tập Hôm Nay (+50 XP)");
    }

    this.updateUserUI();
    this.renderDailyGoal();

    const qualityNames = ["Quên (1 ngày)", "Khó", "Tốt", "Dễ"];
    this.showToast(`Đã ghi nhận [${qualityNames[quality]}]: +10 XP`);

    const now = Date.now();
    const remainingDue = this.srs.getDueCards(now);
    if (remainingDue.length > 0) {
      if (remainingDue.some(c => c.id === currentItem.id)) {
        this.currentCardIndex = (this.currentCardIndex + 1) % remainingDue.length;
      } else {
        this.currentCardIndex = Math.min(this.currentCardIndex, remainingDue.length - 1);
      }
    } else {
      this.currentCardIndex = (this.currentCardIndex + 1) % VOCABULARY_DATA.length;
    }

    const nextList = remainingDue.length > 0 ? remainingDue : VOCABULARY_DATA;
    const nextItem = nextList[this.currentCardIndex % nextList.length];
    const updatedSrs = this.progressStore.saveSRSState({
      currentCardId: nextItem?.id || null,
      isFlipped: false,
      sessionReviewedIds: [...prevReviewed, currentItem.id]
    });

    this.updateSRSView({ preserveFlip: false, restoreCard: false });
    this.updateResumePointSafe({
      tabId: "tabSRS",
      module: "srs",
      label: nextItem ? `Flashcard SRS: ${nextItem.hanzi}` : "Flashcards SRS SM-2",
      detail: `Đã ôn ${updatedSrs.sessionReviewedIds.length} thẻ`,
      targetId: nextItem?.id || null,
      subState: { recallMode: this.srsRecallMode }
    });
  }

  // ========================== TAB 4: LUYỆN VIẾT BÚT THUẬN ==========================
  initWritingTab() {
    const canvasEl = document.getElementById("hanziCanvas");
    if (!canvasEl) return;

    this.writingCanvas = new HanziWritingCanvas(canvasEl, {
      char: "研",
      showGhost: true,
      gridType: "mi",
      fontStyle: "kaiti",
      onStrokeChange: (count) => this.updateWritingStrokeCounter(count),
      onStrokeGuideChange: (idx, total, status) => this.updateStrokeGuideUI(idx, total, status)
    });

    const selectorList = document.getElementById("charSelectorList");
    const searchInput = document.getElementById("inputSearchWritingChar");
    const levelSelect = document.getElementById("selectWritingLevel");

    if (selectorList) {
      this.renderWritingCharsList("all", "");

      if (searchInput) {
        searchInput.addEventListener("input", () => {
          this.renderWritingCharsList(levelSelect?.value || "all", searchInput.value);
        });
      }

      if (levelSelect) {
        levelSelect.addEventListener("change", () => {
          const lvl = levelSelect.value || "all";
          this.renderWritingCharsList(lvl, searchInput?.value || "");
          if (!this.isRestoring) {
            this.progressStore.saveWritingState({ levelFilter: lvl });
          }
        });
      }

      this.updateWritingCharDetails("研");
      this.updateWritingStrokeCounter(0);
    }

    // Chống tỳ tay (Palm Rejection) trên lớp phủ #hanziWriterTarget khi bật Chỉ Nhận Bút
    const writerTarget = document.getElementById("hanziWriterTarget");
    if (writerTarget) {
      const guardWriterTouch = (e) => {
        if (!this.writingCanvas) return;
        const firstTouch = e.touches?.[0] || e.changedTouches?.[0];
        const pType = e.pointerType || (firstTouch ? (firstTouch.touchType === "stylus" ? "pen" : "touch") : "mouse");
        if (pType === "pen") {
          this.writingCanvas.lastPointerType = "pen";
          this.writingCanvas.lastPenTime = Date.now();
          return;
        }
        if (this.writingCanvas.shouldRejectTouch(pType)) {
          if (e.cancelable !== false && typeof e.preventDefault === "function") {
            e.preventDefault();
          }
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
          if (typeof e.stopPropagation === "function") e.stopPropagation();
        }
      };
      writerTarget.addEventListener("pointerdown", guardWriterTouch, { capture: true });
      writerTarget.addEventListener("pointermove", guardWriterTouch, { capture: true });
      writerTarget.addEventListener("touchstart", guardWriterTouch, { capture: true, passive: false });
      writerTarget.addEventListener("touchmove", guardWriterTouch, { capture: true, passive: false });
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", () => {
        clearTimeout(this._writingResizeTimer);
        this._writingResizeTimer = setTimeout(() => {
          if (document.getElementById("tabWriting")?.classList.contains("active")) {
            this.writingCanvas?.handleResize();
            this.syncHanziWriterSize();
          }
        }, 180);
      });
      window.addEventListener("orientationchange", () => {
        clearTimeout(this._writingResizeTimer);
        this._writingResizeTimer = setTimeout(() => {
          if (document.getElementById("tabWriting")?.classList.contains("active")) {
            this.writingCanvas?.handleResize();
            this.syncHanziWriterSize();
          }
        }, 280);
      });
    }

    // Chế độ Tự Viết Apple Pencil vs Kiểm Tra Bút Thuận
    document.querySelectorAll("#writingModeBar .subbar-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-write-mode") || "freehand";
        this.setWritingMode(mode);
      });
    });

    // Chọn 4 ngòi bút viết tay
    document.querySelectorAll(".btn-pen-type").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-pen-type").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const penType = btn.getAttribute("data-pen") || "ballpoint";
        if (this.writingCanvas) {
          this.writingCanvas.setPenType(penType);
          this.writingCanvas.render();
        }
        if (!this.isRestoring) {
          this.progressStore.saveWritingState({ penType });
        }
        const penNames = {
          ballpoint: "Bút bi thanh 0.5mm",
          gel: "Bút gel 0.7mm (nét tròn đậm)",
          fountain: "Ngòi mài thanh đậm (ngang mảnh, sổ đậm)",
          brush: "Bút lông tiểu khải (vuốt nhọn theo lực nhấn)"
        };
        this.showToast(`Đã chuyển ngòi bút: ${penNames[penType] || penType}`);
      });
    });

    // Thanh trượt độ dày nét bút
    const penWidthInput = document.getElementById("inputPenWidth");
    const penWidthBadge = document.getElementById("penWidthValue");
    if (penWidthInput) {
      penWidthInput.addEventListener("input", () => {
        const val = parseFloat(penWidthInput.value) || 1.0;
        if (penWidthBadge) penWidthBadge.textContent = `${val.toFixed(1)}x`;
        this.writingCanvas?.setWidthScale(val);
      });
      penWidthInput.addEventListener("change", () => {
        const val = parseFloat(penWidthInput.value) || 1.0;
        if (!this.isRestoring) {
          this.progressStore.saveWritingState({ widthScale: val });
        }
      });
    }

    // Bật/Tắt số thứ tự nét 1, 2, 3 trên bảng viết
    document.getElementById("btnToggleStrokeNumbers")?.addEventListener("click", () => {
      if (!this.writingCanvas) return;
      const next = !this.writingCanvas.showStrokeNumbers;
      this.writingCanvas.setShowStrokeNumbers(next);
      const btn = document.getElementById("btnToggleStrokeNumbers");
      if (btn) btn.textContent = `Số Thứ Tự Nét: ${next ? "BẬT" : "TẮT"}`;
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ showStrokeNumbers: next });
      }
    });

    // Chọn màu mực viết
    document.querySelectorAll(".ink-swatch").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".ink-swatch").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const color = btn.getAttribute("data-ink") || "#18181b";
        this.writingCanvas?.setInkColor(color);
        if (!this.isRestoring) {
          this.progressStore.saveWritingState({ inkColor: color });
        }
        if (this.writingMode === "quiz") this.startStrokeQuiz();
      });
    });

    // Chọn phông chữ mẫu (Khải Thư viết tay vs Thư Pháp Bút Lông)
    document.getElementById("selectWritingFont")?.addEventListener("change", (e) => {
      const style = e.target.value || "kaiti";
      this.writingCanvas?.setFontStyle(style);
      const cls = style === "brush" ? "brush-font" : "handwriting-font";
      const heroEl = document.getElementById("detailCharHanzi");
      if (heroEl) {
        heroEl.classList.remove("kaiti-font", "brush-font", "handwriting-font");
        heroEl.classList.add(cls);
      }
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ fontStyle: style });
      }
      this.showToast(style === "brush" ? "Đã đổi phông mẫu: Thư Pháp Bút Lông" : "Đã đổi phông mẫu: Khải Thư Viết Tay (Văn Khải)");
    });

    // Nút Chỉ Nhận Bút (Chống chạm tay khi viết bằng bút cảm ứng)
    document.getElementById("btnTogglePencilOnly")?.addEventListener("click", () => {
      const next = !this.writingCanvas.pencilOnly;
      this.writingCanvas.setPencilOnlyMode(next);
      const btn = document.getElementById("btnTogglePencilOnly");
      if (btn) {
        btn.textContent = `Chỉ Nhận Bút: ${next ? "BẬT" : "TẮT"}`;
        btn.classList.toggle("pencil-active", next);
      }
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ pencilOnly: next });
      }
      this.showToast(next
        ? "Đã bật chế độ Chỉ Nhận Bút (bỏ qua chạm ngón tay và lòng bàn tay)"
        : "Đã tắt chế độ Chỉ Nhận Bút (cho phép viết bằng cả ngón tay và chuột)");
    });

    document.getElementById("btnSpeakWritingChar")?.addEventListener("click", () => {
      const ch = this.writingCanvas?.charToPractice || "研";
      const btn = document.getElementById("btnSpeakWritingChar");
      this.speech.speak(
        ch,
        () => { if (btn) btn.textContent = "Đang đọc..."; },
        () => { if (btn) btn.textContent = "Nghe Phát Âm"; }
      );
    });

    document.getElementById("btnToggleExpandCanvas")?.addEventListener("click", () => {
      this.toggleCanvasExpanded();
    });

    document.getElementById("btnToggleGhost")?.addEventListener("click", () => {
      this.writingCanvas.toggleGhost();
      const btn = document.getElementById("btnToggleGhost");
      if (btn) btn.textContent = `Mẫu Nét Mờ: ${this.writingCanvas.showGhost ? 'BẬT' : 'TẮT'}`;
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ showGhost: this.writingCanvas.showGhost });
      }
      if (this.writingMode === "quiz" && this.hanziWriterInstance) {
        this.writingCanvas.showGhost ? this.hanziWriterInstance.showOutline() : this.hanziWriterInstance.hideOutline();
      }
    });

    document.getElementById("btnAnimateStrokes")?.addEventListener("click", () => {
      this.animateCurrentCharStrokes();
    });

    document.getElementById("btnToggleGrid")?.addEventListener("click", () => {
      const nextGrid = this.writingCanvas.toggleGrid();
      const btn = document.getElementById("btnToggleGrid");
      const labels = {
        mi: "Lưới: Mễ tự (米)",
        tian: "Lưới: Điền tự (田)",
        hui: "Lưới: Hồi cung (回)"
      };
      if (btn) btn.textContent = labels[nextGrid] || "Lưới: Mễ tự (米)";
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ gridType: nextGrid });
      }
    });

    document.getElementById("btnUndoStroke")?.addEventListener("click", () => this.writingCanvas.undo());
    document.getElementById("btnClearCanvas")?.addEventListener("click", () => {
      if (this.writingMode === "quiz") {
        if (typeof window === "undefined" || typeof window.HanziWriter === "undefined") {
          this.setWritingMode("freehand");
          const quizStatus = document.getElementById("writingQuizStatus");
          if (quizStatus) {
            quizStatus.style.display = "block";
            quizStatus.textContent = "Đang ngoại tuyến hoặc chưa tải xong dữ liệu bút thuận. Chuyển về chế độ Viết Theo Thứ Tự Nét.";
          }
          this.writingCanvas.clear();
          return;
        }
        this.startStrokeQuiz();
      } else {
        this.writingCanvas.clear();
      }
    });

    document.getElementById("btnCompleteWriting")?.addEventListener("click", () => {
      this.completeCurrentWritingChar();
    });
  }

  renderWritingCharsList(level = "all", query = "") {
    const selectorList = document.getElementById("charSelectorList");
    if (!selectorList) return;

    let filteredVocab = VOCABULARY_DATA;
    if (level && level !== "all") {
      filteredVocab = VOCABULARY_DATA.filter(v => v.level === level);
    }

    let chars = Array.from(new Set(filteredVocab.flatMap(v => v.hanzi.split(""))));

    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      chars = chars.filter(ch => {
        if (ch.includes(q)) return true;
        const info = HANZI_CHAR_DETAILS[ch];
        if (info) {
          if (info.pinyin.toLowerCase().includes(q)) return true;
          if (info.hanViet.toLowerCase().includes(q)) return true;
          if (info.meaning.toLowerCase().includes(q)) return true;
        }
        return false;
      });
    }

    if (chars.length === 0) {
      selectorList.innerHTML = `<div style="font-size: 0.82rem; color: var(--ink-muted); padding: 14px; text-align: center; width: 100%;">Không tìm thấy chữ Hán nào phù hợp</div>`;
      return;
    }

    selectorList.innerHTML = chars.map((ch, idx) => {
      let sub = "";
      const info = HANZI_CHAR_DETAILS[ch];
      if (info && info.hanViet) {
        sub = info.hanViet.split("/")[0].trim();
      } else {
        const matchWord = VOCABULARY_DATA.find(v => v.hanzi.includes(ch));
        if (matchWord) {
          const pos = matchWord.hanzi.indexOf(ch);
          const hvSyllables = matchWord.hanViet.split(/\s+/);
          sub = (pos >= 0 && pos < hvSyllables.length) ? hvSyllables[pos] : matchWord.meaning.slice(0, 4);
        }
      }

      const isCurrent = (this.writingCanvas?.charToPractice === ch) || (idx === 0 && !this.writingCanvas?.charToPractice);
      return `
        <button type="button" class="char-btn ${isCurrent ? 'active' : ''}" data-char="${ch}" title="${sub ? `${ch} (${sub})` : ch}">
          <span class="char-btn-hanzi">${ch}</span>
          <span class="char-btn-sub">${sub || 'Chữ Hán'}</span>
        </button>
      `;
    }).join("");

    selectorList.querySelectorAll(".char-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const ch = btn.getAttribute("data-char");
        this.loadWritingCharacter(ch);
      });
    });
  }

  restoreWritingState() {
    if (!this.writingCanvas) return;
    const w = this.progressStore.getState().writing;
    const levelSelect = document.getElementById("selectWritingLevel");
    const searchInput = document.getElementById("inputSearchWritingChar");

    if (levelSelect) {
      const hasLvl = Array.from(levelSelect.options).some(o => o.value === w.levelFilter);
      levelSelect.value = hasLvl ? w.levelFilter : "all";
    }
    this.renderWritingCharsList(levelSelect?.value || "all", searchInput?.value || "");

    const penType = w.penType || "ballpoint";
    this.writingCanvas.setPenType(penType);
    document.querySelectorAll(".btn-pen-type").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-pen") === penType);
    });

    const inkColor = w.inkColor || "#18181b";
    this.writingCanvas.setInkColor(inkColor);
    document.querySelectorAll(".ink-swatch").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-ink") === inkColor);
    });

    const fontStyle = w.fontStyle === "brush" ? "brush" : "kaiti";
    this.writingCanvas.setFontStyle(fontStyle);
    const fontSel = document.getElementById("selectWritingFont");
    if (fontSel) fontSel.value = fontStyle;
    const heroEl = document.getElementById("detailCharHanzi");
    if (heroEl) {
      heroEl.classList.remove("kaiti-font", "brush-font", "handwriting-font");
      heroEl.classList.add(fontStyle === "brush" ? "brush-font" : "handwriting-font");
    }

    const gridType = ["mi", "tian", "hui"].includes(w.gridType) ? w.gridType : "mi";
    this.writingCanvas.toggleGrid(gridType);
    const gridBtn = document.getElementById("btnToggleGrid");
    const gridLabels = {
      mi: "Lưới: Mễ tự (米)",
      tian: "Lưới: Điền tự (田)",
      hui: "Lưới: Hồi cung (回)"
    };
    if (gridBtn) gridBtn.textContent = gridLabels[gridType] || "Lưới: Mễ tự (米)";

    const pencilOnly = Boolean(w.pencilOnly);
    this.writingCanvas.setPencilOnlyMode(pencilOnly);
    const pencilBtn = document.getElementById("btnTogglePencilOnly");
    if (pencilBtn) {
      pencilBtn.textContent = `Chỉ Nhận Bút: ${pencilOnly ? "BẬT" : "TẮT"}`;
      pencilBtn.classList.toggle("pencil-active", pencilOnly);
    }

    const widthScale = Math.max(0.6, Math.min(2.4, parseFloat(w.widthScale) || 1.0));
    this.writingCanvas.setWidthScale(widthScale);
    const penWidthInput = document.getElementById("inputPenWidth");
    const penWidthBadge = document.getElementById("penWidthValue");
    if (penWidthInput) penWidthInput.value = String(widthScale);
    if (penWidthBadge) penWidthBadge.textContent = `${widthScale.toFixed(1)}x`;

    const showStrokeNumbers = w.showStrokeNumbers !== false;
    this.writingCanvas.setShowStrokeNumbers(showStrokeNumbers);
    const strokeNumBtn = document.getElementById("btnToggleStrokeNumbers");
    if (strokeNumBtn) strokeNumBtn.textContent = `Số Thứ Tự Nét: ${showStrokeNumbers ? "BẬT" : "TẮT"}`;

    const showGhost = w.showGhost !== false;
    this.writingCanvas.toggleGhost(showGhost);
    const ghostBtn = document.getElementById("btnToggleGhost");
    if (ghostBtn) ghostBtn.textContent = `Mẫu Nét Mờ: ${showGhost ? "BẬT" : "TẮT"}`;

    const hasHanziWriter = typeof window !== "undefined" && typeof window.HanziWriter !== "undefined";
    this.writingMode = (w.mode === "quiz" && hasHanziWriter) ? "quiz" : "freehand";
    document.querySelectorAll("#writingModeBar .subbar-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-write-mode") === this.writingMode);
    });
    const quizStatusEl = document.getElementById("writingQuizStatus");
    if (w.mode === "quiz" && !hasHanziWriter) {
      if (quizStatusEl) {
        quizStatusEl.style.display = "block";
        quizStatusEl.textContent = "Đang ngoại tuyến hoặc chưa tải xong dữ liệu bút thuận. Chuyển về chế độ Viết Theo Thứ Tự Nét.";
      }
    } else if (this.writingMode === "freehand" && quizStatusEl) {
      quizStatusEl.style.display = "none";
    }

    this.loadWritingCharacter(w.char || "研");
    this.writingPracticeHistory = this.progressStore.getWritingHistory();
    this.renderWritingPracticeHistory();
  }

  syncHanziWriterSize() {
    if (this.writingMode !== "quiz" || !this.writingCanvas) return;
    if (!document.getElementById("tabWriting")?.classList.contains("active")) return;
    const size = Math.min(this.writingCanvas.displayWidth || 320, this.writingCanvas.displayHeight || 320);
    if (size < 60) return;
    if (this.hanziWriterInstance && typeof this.hanziWriterInstance.updateDimensions === "function") {
      try {
        this.hanziWriterInstance.updateDimensions({ width: size, height: size, padding: 20 });
        return;
      } catch (_) {}
    }
    this.startStrokeQuiz();
  }

  loadWritingCharacter(ch) {
    if (!ch || !this.writingCanvas) return;
    this.lastWritingQuizMistakes = 0;
    document.querySelectorAll("#charSelectorList .char-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-char") === ch);
    });
    this.writingCanvas.setChar(ch);
    const infoEl = document.getElementById("canvasCharInfo");
    if (infoEl) infoEl.textContent = `Chữ: ${ch}`;
    this.updateWritingCharDetails(ch);
    this.updateWritingStrokeCounter(0);
    this.loadStrokeOrderForChar(ch);

    if (!this.isRestoring) {
      this.progressStore.saveWritingState({ char: ch });
      this.updateResumePointSafe({
        tabId: "tabWriting",
        module: "writing",
        label: `Luyện viết chữ ${ch}`,
        detail: this.writingMode === "quiz" ? "Kiểm tra bút thuận" : "Tự viết Apple Pencil",
        targetId: ch,
        subState: { mode: this.writingMode }
      });
    }

    if (this.writingMode === "quiz") {
      if (document.getElementById("tabWriting")?.classList.contains("active")) {
        this.startStrokeQuiz();
      } else {
        this.hanziWriterInstance = null;
      }
    } else {
      const targetEl = document.getElementById("hanziWriterTarget");
      if (targetEl) {
        targetEl.style.display = "none";
        targetEl.innerHTML = "";
      }
      this.hanziWriterInstance = null;
    }
  }

  loadStrokeOrderForChar(ch) {
    if (!this.writingCanvas) return;
    this.writingCanvas.setStrokeData(null);
    const hintEl = document.getElementById("writingStepHint");
    const stepperEl = document.getElementById("writingStrokeStepper");
    if (typeof window !== "undefined" && window.HanziWriter && typeof window.HanziWriter.loadCharacterData === "function") {
      if (hintEl) hintEl.textContent = `Đang tải thứ tự nét cho chữ "${ch}"...`;
      window.HanziWriter.loadCharacterData(ch).then((charData) => {
        if (!this.writingCanvas || this.writingCanvas.charToPractice !== ch) return;
        this.writingCanvas.setStrokeData(charData);
      }).catch(() => {
        if (hintEl) hintEl.textContent = `Chế độ tự viết chữ "${ch}" (ngoại tuyến).`;
        if (stepperEl) stepperEl.innerHTML = "";
      });
    } else {
      const total = HANZI_CHAR_DETAILS[ch]?.strokes || "?";
      if (hintEl) hintEl.textContent = `Chữ "${ch}" gồm ${total} nét (ngoại tuyến).`;
      if (stepperEl) stepperEl.innerHTML = "";
    }
  }

  updateStrokeGuideUI(guidedIdx, total, status = "init") {
    const hintEl = document.getElementById("writingStepHint");
    const stepperEl = document.getElementById("writingStrokeStepper");
    if (!hintEl || !stepperEl) return;

    if (!total || total <= 0) {
      hintEl.textContent = "Viết tự do theo mẫu chữ mờ bên dưới.";
      stepperEl.innerHTML = "";
      return;
    }

    if (guidedIdx >= total) {
      hintEl.textContent = `Hoàn thành đủ ${total}/${total} nét theo đúng thứ tự! Bấm "Hoàn Thành" để lưu.`;
    } else if (status === "mismatch") {
      hintEl.textContent = `Gợi ý: Viết nét số ${guidedIdx + 1}/${total} trước (theo đường nét đứt và mũi tên đỏ).`;
    } else {
      hintEl.textContent = `Nét ${guidedIdx + 1}/${total}: Đặt bút tại số ${guidedIdx + 1} và kéo theo hướng mũi tên.`;
    }

    stepperEl.innerHTML = Array.from({ length: total }, (_, i) => {
      const cls = i < guidedIdx ? "done" : (i === guidedIdx ? "current" : "");
      return `<button type="button" class="stroke-step-pill ${cls}" data-step-idx="${i}" title="Xem hướng dẫn nét ${i + 1}">${i + 1}</button>`;
    }).join("");

    stepperEl.querySelectorAll(".stroke-step-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        const stepIdx = parseInt(pill.getAttribute("data-step-idx"), 10);
        if (!isNaN(stepIdx)) {
          this.writingCanvas?.setGuidedStrokeIndex(stepIdx);
        }
      });
    });
  }

  updateWritingStrokeCounter(drawnCount) {
    const el = document.getElementById("writingStrokeCounter");
    if (!el || !this.writingCanvas) return;
    const ch = this.writingCanvas.charToPractice;
    const stdStrokes = HANZI_CHAR_DETAILS[ch]?.strokes || "?";
    el.textContent = `Nét: ${drawnCount} / ${stdStrokes}`;
  }

  setWritingMode(mode, { preserveStatus = false } = {}) {
    this.writingMode = mode === "quiz" ? "quiz" : "freehand";
    document.querySelectorAll("#writingModeBar .subbar-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-write-mode") === this.writingMode);
    });

    const quizStatus = document.getElementById("writingQuizStatus");
    const targetEl = document.getElementById("hanziWriterTarget");

    if (this.writingMode === "quiz") {
      if (typeof window === "undefined" || typeof window.HanziWriter === "undefined") {
        this.writingMode = "freehand";
        document.querySelectorAll("#writingModeBar .subbar-btn").forEach(btn => {
          btn.classList.toggle("active", btn.getAttribute("data-write-mode") === "freehand");
        });
        if (quizStatus) {
          quizStatus.style.display = "block";
          quizStatus.textContent = "Đang ngoại tuyến hoặc chưa tải xong dữ liệu bút thuận. Chuyển về chế độ Viết Theo Thứ Tự Nét.";
        }
        if (!this.isRestoring) {
          this.progressStore.saveWritingState({ mode: "freehand" });
        }
        return;
      }
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ mode: "quiz" });
        const ch = this.writingCanvas?.charToPractice || "研";
        this.updateResumePointSafe({
          tabId: "tabWriting",
          module: "writing",
          label: `Luyện viết chữ ${ch}`,
          detail: "Kiểm tra bút thuận",
          targetId: ch,
          subState: { mode: "quiz" }
        });
      }
      if (document.getElementById("tabWriting")?.classList.contains("active")) {
        this.startStrokeQuiz();
      }
    } else {
      if (this.hanziWriterInstance) {
        try { this.hanziWriterInstance.cancelQuiz(); } catch (_) {}
        this.hanziWriterInstance = null;
      }
      if (targetEl) {
        targetEl.style.display = "none";
        targetEl.innerHTML = "";
      }
      if (quizStatus && !preserveStatus) quizStatus.style.display = "none";
      const ghostBtn = document.getElementById("btnToggleGhost");
      if (ghostBtn) ghostBtn.textContent = `Mẫu Nét Mờ: ${this.writingCanvas.showGhost ? "BẬT" : "TẮT"}`;
      this.writingCanvas.render();
      if (!this.isRestoring) {
        this.progressStore.saveWritingState({ mode: "freehand" });
        const ch = this.writingCanvas?.charToPractice || "研";
        this.updateResumePointSafe({
          tabId: "tabWriting",
          module: "writing",
          label: `Luyện viết chữ ${ch}`,
          detail: "Viết theo thứ tự nét",
          targetId: ch,
          subState: { mode: "freehand" }
        });
      }
    }
  }

  startStrokeQuiz() {
    const targetEl = document.getElementById("hanziWriterTarget");
    const quizStatus = document.getElementById("writingQuizStatus");
    if (typeof window === "undefined" || typeof window.HanziWriter === "undefined") {
      this.setWritingMode("freehand");
      if (quizStatus) {
        quizStatus.style.display = "block";
        quizStatus.textContent = "Đang ngoại tuyến hoặc chưa tải xong dữ liệu bút thuận. Chuyển về chế độ Viết Theo Thứ Tự Nét.";
      }
      return;
    }
    if (!targetEl) return;

    this.lastWritingQuizMistakes = 0;
    const ch = this.writingCanvas.charToPractice || "研";
    const size = Math.min(this.writingCanvas.displayWidth || 320, this.writingCanvas.displayHeight || 320);

    // Giữ lưới ô tập viết hiển thị rõ trên canvas nền
    const prevGhost = this.writingCanvas.showGhost;
    this.writingCanvas.strokes = [];
    this.writingCanvas.showGhost = false;
    this.writingCanvas.render();
    this.writingCanvas.showGhost = prevGhost;

    targetEl.innerHTML = "";
    targetEl.style.display = "flex";
    if (quizStatus) {
      quizStatus.style.display = "block";
      quizStatus.textContent = `Viết chữ "${ch}" theo đúng thứ tự nét từ nét 1. Sai 2 lần hệ thống sẽ phát sáng gợi ý nét đúng.`;
    }

    try {
      this.hanziWriterInstance = window.HanziWriter.create(targetEl, ch, {
        width: size,
        height: size,
        padding: 20,
        showOutline: prevGhost,
        showCharacter: false,
        strokeColor: this.writingCanvas.inkColor || "#18181b",
        radicalColor: "#b91c1c",
        outlineColor: "#cbd5e1",
        highlightColor: "#b91c1c",
        drawingWidth: 16,
        onLoadCharDataError: () => {
          this.hanziWriterInstance = null;
          this.setWritingMode("freehand", { preserveStatus: true });
          if (quizStatus) {
            quizStatus.style.display = "block";
            quizStatus.textContent = `Không tải được dữ liệu bút thuận cho chữ "${ch}" khi ngoại tuyến. Đã chuyển về chế độ Viết Theo Thứ Tự Nét.`;
          }
        }
      });

      const quizPromise = this.hanziWriterInstance.quiz({
        showHintAfterMisses: 2,
        onCorrectStroke: (data) => {
          this.updateWritingStrokeCounter(data.strokeNum + 1);
          if (quizStatus) {
            quizStatus.textContent = `Chính xác nét ${data.strokeNum + 1}! Còn ${data.strokesRemaining} nét nữa.`;
          }
        },
        onMistake: (data) => {
          this.lastWritingQuizMistakes = data.totalMistakes || 0;
          if (quizStatus) {
            quizStatus.textContent = `Chưa đúng hướng nét ${data.strokeNum + 1} (Lỗi: ${data.totalMistakes}). Hãy đi theo nét từ trái sang phải / trên xuống dưới.`;
          }
        },
        onComplete: (summary) => {
          this.lastWritingQuizMistakes = summary.totalMistakes || 0;
          if (quizStatus) {
            quizStatus.textContent = `Hoàn thành chữ "${ch}" chuẩn bút thuận với ${summary.totalMistakes} lỗi!`;
          }
          this.completeCurrentWritingChar();
        }
      });
      if (quizPromise && typeof quizPromise.catch === "function") {
        quizPromise.catch(() => {});
      }
    } catch (_) {
      this.setWritingMode("freehand");
    }
  }

  animateCurrentCharStrokes() {
    const btn = document.getElementById("btnAnimateStrokes");
    const targetEl = document.getElementById("hanziWriterTarget");
    const ch = this.writingCanvas?.charToPractice || "研";

    if (typeof window !== "undefined" && typeof window.HanziWriter !== "undefined" && targetEl) {
      if (btn) btn.textContent = "Đang chạy nét...";
      const size = Math.min(this.writingCanvas.displayWidth || 320, this.writingCanvas.displayHeight || 320);
      const prevGhost = this.writingCanvas.showGhost;

      // Vẽ khung lưới sạch phía dưới lớp hoạt họa bút thuận
      this.writingCanvas.showGhost = false;
      this.writingCanvas.drawGrid();

      targetEl.innerHTML = "";
      targetEl.style.display = "flex";

      try {
        const animWriter = window.HanziWriter.create(targetEl, ch, {
          width: size,
          height: size,
          padding: 20,
          showOutline: true,
          showCharacter: false,
          strokeAnimationSpeed: 1.15,
          delayBetweenStrokes: 260,
          strokeColor: "#b91c1c",
          radicalColor: "#0d9488",
          outlineColor: "#cbd5e1",
          onLoadCharDataError: () => {
            targetEl.style.display = "none";
            targetEl.innerHTML = "";
            this.writingCanvas.showGhost = prevGhost;
            this.writingCanvas.playStrokeAnimation(() => {
              if (btn) btn.textContent = "Nét Mẫu Bút Thuận";
            });
          }
        });

        const animPromise = animWriter.animateCharacter({
          onComplete: () => {
            if (btn) btn.textContent = "Nét Mẫu Bút Thuận";
            this.writingCanvas.showGhost = prevGhost;
            if (this.writingMode === "quiz") {
              this.startStrokeQuiz();
            } else {
              targetEl.style.display = "none";
              targetEl.innerHTML = "";
              this.writingCanvas.render();
            }
          }
        });
        if (animPromise && typeof animPromise.catch === "function") {
          animPromise.catch(() => {});
        }
        return;
      } catch (_) {
        this.writingCanvas.showGhost = prevGhost;
      }
    }

    if (btn) btn.textContent = "Đang chạy...";
    this.writingCanvas.playStrokeAnimation(() => {
      if (btn) btn.textContent = "Nét Mẫu Bút Thuận";
    });
  }

  completeCurrentWritingChar() {
    const ch = this.writingCanvas?.charToPractice || "研";
    const strokeCount = this.writingCanvas?.strokes?.length || 0;
    const thumb = strokeCount > 0 ? this.writingCanvas?.exportThumbnailDataUrl() : null;

    const rec = this.progressStore.recordWritingPractice(ch, {
      quizMistakes: this.lastWritingQuizMistakes || 0,
      thumbDataUrl: thumb,
      strokes: strokeCount
    });
    this.writingPracticeHistory = rec?.history || this.progressStore.getWritingHistory();
    this.renderWritingPracticeHistory();

    this.userManager.addXP(20, `Luyện viết chữ Hán: ${ch}`);
    const res = this.userManager.recordDailyProgress("writing", 1);
    if (res?.rewardGranted) {
      this.showToast("Chúc mừng! Bạn đã hoàn thành xuất sắc Mục Tiêu Học Tập Hôm Nay (+50 XP)");
    }

    this.updateUserUI();
    this.renderDailyGoal();
    this.updateResumePointSafe({
      tabId: "tabWriting",
      module: "writing",
      label: `Luyện viết chữ ${ch}`,
      detail: `Đã luyện ${rec?.charStats?.count || 1} lần`,
      targetId: ch,
      subState: { mode: this.writingMode }
    });
    this.showToast(`Hoàn thành luyện viết chữ "${ch}" (+20 XP)`);
  }

  renderWritingPracticeHistory() {
    const box = document.getElementById("writingHistoryBox");
    const strip = document.getElementById("writingPracticeHistory");
    const countEl = document.getElementById("writingHistoryCount");
    if (!box || !strip) return;

    if (this.writingPracticeHistory.length === 0) {
      box.style.display = "none";
      return;
    }

    box.style.display = "block";
    if (countEl) countEl.textContent = `${this.writingPracticeHistory.length} chữ`;

    strip.innerHTML = this.writingPracticeHistory.map(item => `
      <button type="button" class="writing-history-item" data-char="${item.char}" title="Bấm để luyện viết lại chữ ${item.char}">
        <img src="${item.dataUrl}" alt="${item.char}">
        <span>${item.char}${item.strokes != null ? ` (${item.strokes} nét)` : ""}</span>
      </button>
    `).join("");

    strip.querySelectorAll(".writing-history-item").forEach(btn => {
      btn.addEventListener("click", () => {
        this.loadWritingCharacter(btn.getAttribute("data-char"));
      });
    });
  }

  toggleCanvasExpanded() {
    const panel = document.querySelector(".canvas-panel");
    const btn = document.getElementById("btnToggleExpandCanvas");
    if (!panel) return;
    const isExpanded = panel.classList.toggle("expanded");
    if (btn) {
      btn.innerHTML = isExpanded
        ? 'Thu Nhỏ <span class="kbd-hint">F</span>'
        : 'Phóng To <span class="kbd-hint">F</span>';
    }
    if (this.writingCanvas) {
      setTimeout(() => {
        this.writingCanvas.handleResize();
        this.syncHanziWriterSize();
      }, 80);
    }
    this.showToast(isExpanded ? "Đã phóng to bảng viết (Tối ưu cho iPad & Laptop)" : "Đã đưa bảng viết về kích thước mặc định");
  }

  updateWritingCharDetails(ch) {
    let details = HANZI_CHAR_DETAILS[ch];
    if (!details) {
      const matchWord = VOCABULARY_DATA.find(v => v.hanzi.includes(ch));
      if (matchWord) {
        const pos = matchWord.hanzi.indexOf(ch);
        const hvParts = matchWord.hanViet.split(/\s+/);
        const pyParts = matchWord.pinyin.split(/\s+/);
        details = {
          pinyin: (pos >= 0 && pos < pyParts.length) ? pyParts[pos] : matchWord.pinyin,
          hanViet: (pos >= 0 && pos < hvParts.length) ? hvParts[pos] : matchWord.hanViet,
          meaning: matchWord.meaning,
          radical: matchWord.radical,
          strokes: 5,
          strokeType: "Quy chuẩn bút thuận",
          compounds: `${matchWord.hanzi} (${matchWord.pinyin} - ${matchWord.meaning})`
        };
      } else {
        details = {
          pinyin: "pīnyīn",
          hanViet: "Hán Việt",
          meaning: "Chữ Hán trong kho dữ liệu luyện viết",
          radical: "Tra cứu bộ thủ",
          strokes: 5,
          strokeType: "Quy chuẩn bút thuận",
          compounds: `${ch} (Đang cập nhật từ ghép)`
        };
      }
    }

    const hanziEl = document.getElementById("detailCharHanzi");
    const pyEl = document.getElementById("detailCharPinyin");
    const hvEl = document.getElementById("detailCharHanViet");
    const meanEl = document.getElementById("detailCharMeaning");
    const radEl = document.getElementById("detailCharRadical");
    const stkEl = document.getElementById("detailCharStrokes");
    const typeEl = document.getElementById("detailCharType");
    const compEl = document.getElementById("detailCharCompounds");

    if (hanziEl) hanziEl.textContent = ch;
    if (pyEl) pyEl.textContent = details.pinyin || "";
    if (hvEl) hvEl.textContent = details.hanViet || "";
    if (meanEl) meanEl.textContent = details.meaning || "";
    if (radEl) radEl.textContent = details.radical || "";
    if (stkEl) stkEl.textContent = details.strokes ? `${details.strokes} nét` : "";
    if (typeEl) typeEl.textContent = details.strokeType || "Kết cấu quy chuẩn";
    if (compEl) compEl.textContent = details.compounds || "";
  }

  // ========================== TAB 5: NGHE THANH ĐIỆU & PHÁT ÂM AI ==========================
  initSpeechTab() {
    this.renderSpeechTarget();
    this.initToneDrill();

    document.querySelectorAll("#speechModeBar .subbar-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-speech-mode") || "production";
        this.applySpeechMode(mode);
        if (!this.isRestoring) {
          this.progressStore.saveSpeechState({ mode });
          const word = VOCABULARY_DATA[this.speechTargetIndex];
          this.updateResumePointSafe({
            tabId: "tabSpeech",
            module: "speech",
            label: mode === "tone-drill" ? "Luyện nghe 4 thanh điệu" : `Luyện phát âm: ${word?.hanzi || "Từ vựng"}`,
            detail: `Tốc độ ${this.speech.speechRate || 1.0}x`,
            targetId: word?.id || null,
            subState: { mode, targetIndex: this.speechTargetIndex }
          });
        }
      });
    });

    document.querySelectorAll(".btn-speed-toggle").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-speed-toggle").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const rate = parseFloat(btn.getAttribute("data-rate")) || 1.0;
        this.speech.setSpeechRate(rate);
        if (!this.isRestoring) {
          this.progressStore.saveSpeechState({ speechRate: rate });
        }
        this.showToast(`Đã đổi tốc độ phát âm: ${rate === 0.75 ? "Chậm rãi 0.75x" : "Tự nhiên 1.0x"}`);
      });
    });

    document.getElementById("btnPlaySpeechTarget")?.addEventListener("click", () => {
      const item = VOCABULARY_DATA[this.speechTargetIndex];
      if (item) this.speech.speak(item.hanzi);
    });

    document.getElementById("btnNextSpeechTarget")?.addEventListener("click", () => {
      this.speechTargetIndex = (this.speechTargetIndex + 1) % VOCABULARY_DATA.length;
      this.renderSpeechTarget();
      const item = VOCABULARY_DATA[this.speechTargetIndex];
      if (!this.isRestoring && item) {
        this.progressStore.saveSpeechState({
          targetIndex: this.speechTargetIndex,
          targetWordId: item.id
        });
        this.updateResumePointSafe({
          tabId: "tabSpeech",
          module: "speech",
          label: `Luyện phát âm: ${item.hanzi}`,
          detail: `Tốc độ ${this.speech.speechRate || 1.0}x`,
          targetId: item.id,
          subState: { mode: "production", targetIndex: this.speechTargetIndex }
        });
      }
    });

    const btnRecord = document.getElementById("btnRecordVoice");
    if (btnRecord) {
      btnRecord.addEventListener("click", () => {
        const item = VOCABULARY_DATA[this.speechTargetIndex];
        if (!item) return;

        btnRecord.textContent = "Đang nghe... Hãy phát âm!";
        btnRecord.classList.add("btn-teal");

        this.speech.evaluatePronunciation(
          item.hanzi,
          (result) => {
            btnRecord.textContent = "Bấm Micro Luyện Đọc";
            btnRecord.classList.remove("btn-teal");
            this.renderSpeechResult(result);

            if (result.isMatched) {
              this.userManager.addXP(30, `Luyện phát âm chuẩn: ${item.hanzi} (${result.similarity}%)`);
              this.progressStore.markSpeechPracticed(item.id, result.similarity);

              const res = this.userManager.recordDailyProgress("speech", 1);
              if (res?.rewardGranted) {
                this.showToast("Chúc mừng! Bạn đã hoàn thành xuất sắc Mục Tiêu Học Tập Hôm Nay (+50 XP)");
              }

              this.updateUserUI();
              this.renderDailyGoal();
              this.updateResumePointSafe({
                tabId: "tabSpeech",
                module: "speech",
                label: `Luyện phát âm: ${item.hanzi}`,
                detail: `Độ khớp ${result.similarity}%`,
                targetId: item.id,
                subState: { mode: "production", targetIndex: this.speechTargetIndex }
              });
              this.showToast("Phát âm rất chuẩn xác! +30 XP");
            }
          },
          (errorMsg) => {
            btnRecord.textContent = "Bấm Micro Luyện Đọc";
            btnRecord.classList.remove("btn-teal");
            this.showToast("Lỗi: " + errorMsg);
          }
        );
      });
    }
  }

  applySpeechMode(mode) {
    const activeMode = mode === "tone-drill" ? "tone-drill" : "production";
    document.querySelectorAll("#speechModeBar .subbar-btn").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-speech-mode") === activeMode);
    });
    const prodEl = document.getElementById("speechProductionPanel");
    const toneEl = document.getElementById("speechToneDrillPanel");
    if (prodEl) prodEl.style.display = activeMode === "production" ? "block" : "none";
    if (toneEl) toneEl.style.display = activeMode === "tone-drill" ? "block" : "none";
  }

  restoreSpeechState() {
    const sp = this.progressStore.getState().speech;
    let idx = typeof sp.targetIndex === "number" ? sp.targetIndex : 0;
    if (sp.targetWordId) {
      const found = VOCABULARY_DATA.findIndex(v => v.id === sp.targetWordId);
      if (found !== -1) idx = found;
    }
    this.speechTargetIndex = Math.max(0, Math.min(VOCABULARY_DATA.length - 1, idx));

    const rate = typeof sp.speechRate === "number" && sp.speechRate > 0 ? sp.speechRate : 0.92;
    this.speech.setSpeechRate(rate);
    document.querySelectorAll(".btn-speed-toggle").forEach(btn => {
      const btnRate = parseFloat(btn.getAttribute("data-rate"));
      const shouldActive = Math.abs(btnRate - rate) < 0.01 || (Math.abs(rate - 0.92) < 0.01 && Math.abs(btnRate - 1.0) < 0.01);
      btn.classList.toggle("active", shouldActive);
    });

    this.toneDrillState = {
      setIndex: sp.toneDrillState?.setIndex ?? 0,
      targetIndex: sp.toneDrillState?.targetIndex ?? 0,
      correct: sp.toneDrillState?.correct ?? 0,
      total: sp.toneDrillState?.total ?? 0,
      answered: Boolean(sp.toneDrillState?.answered)
    };

    this.applySpeechMode(sp.mode || "production");
    this.renderSpeechTarget();
    this.renderToneDrill();
  }

  initToneDrill() {
    const savedTone = this.progressStore.getState().speech?.toneDrillState;
    if (savedTone) {
      this.toneDrillState = { ...savedTone };
    }
    this.renderToneDrill();

    document.getElementById("btnPlayToneDrillAudio")?.addEventListener("click", () => {
      const set = TONE_DRILL_SETS[this.toneDrillState.setIndex];
      const target = set?.options[this.toneDrillState.targetIndex];
      if (target) {
        const prevRate = this.speech.speechRate;
        this.speech.setSpeechRate(1.0);
        this.speech.speak(target.hanzi, null, () => this.speech.setSpeechRate(prevRate));
      }
    });

    document.getElementById("btnPlayToneDrillSlow")?.addEventListener("click", () => {
      const set = TONE_DRILL_SETS[this.toneDrillState.setIndex];
      const target = set?.options[this.toneDrillState.targetIndex];
      if (target) {
        const prevRate = this.speech.speechRate;
        this.speech.setSpeechRate(0.75);
        this.speech.speak(target.hanzi, null, () => this.speech.setSpeechRate(prevRate));
      }
    });

    document.getElementById("btnNextToneDrill")?.addEventListener("click", () => {
      this.pickRandomToneQuestion(true);
    });
  }

  pickRandomToneQuestion(autoPlay = false) {
    const nextSet = Math.floor(Math.random() * TONE_DRILL_SETS.length);
    const set = TONE_DRILL_SETS[nextSet];
    const nextTarget = Math.floor(Math.random() * set.options.length);
    this.toneDrillState.setIndex = nextSet;
    this.toneDrillState.targetIndex = nextTarget;
    this.toneDrillState.answered = false;
    this.renderToneDrill();
    if (!this.isRestoring) {
      this.progressStore.saveSpeechState({
        toneDrillState: { ...this.toneDrillState }
      });
    }
    if (autoPlay) {
      this.speech.speak(set.options[nextTarget].hanzi);
    }
  }

  renderToneDrill() {
    const set = TONE_DRILL_SETS[this.toneDrillState.setIndex] || TONE_DRILL_SETS[0];
    if (!set) return;

    const groupEl = document.getElementById("toneDrillGroupLabel");
    if (groupEl) groupEl.textContent = `${set.groupLabel} - Nghe và chọn đúng từ bạn nghe được`;

    const scoreEl = document.getElementById("toneDrillScoreBadge");
    if (scoreEl) scoreEl.textContent = `Đúng: ${this.toneDrillState.correct} / ${this.toneDrillState.total}`;

    const grid = document.getElementById("toneDrillOptionsGrid");
    const feedbackEl = document.getElementById("toneDrillFeedback");
    if (feedbackEl) feedbackEl.style.display = "none";
    if (!grid) return;

    grid.innerHTML = set.options.map((opt, idx) => `
      <button type="button" class="tone-option-btn" data-tone-idx="${idx}">
        <div>
          <div class="handwriting-font" style="font-size: 1.7rem; font-weight: 700;">${opt.hanzi}</div>
          <div style="font-size: 0.92rem; font-weight: 700; color: var(--primary);">${opt.pinyin}</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 0.78rem; color: var(--ink-muted); font-weight: 700;">${opt.toneLabel}</div>
          <div style="font-size: 0.85rem; color: var(--ink-secondary);">${opt.meaning}</div>
        </div>
      </button>
    `).join("");

    if (this.toneDrillState.answered) {
      const targetIdx = this.toneDrillState.targetIndex;
      const target = set.options[targetIdx];
      grid.querySelectorAll(".tone-option-btn").forEach(btn => {
        const idx = parseInt(btn.getAttribute("data-tone-idx"), 10);
        btn.disabled = true;
        if (idx === targetIdx) btn.classList.add("correct");
      });
      if (feedbackEl && target) {
        feedbackEl.style.display = "block";
        feedbackEl.textContent = `Đã trả lời: Đáp án là ${target.hanzi} (${target.pinyin} - ${target.toneLabel}: ${target.meaning}). Bấm "Câu Tiếp Theo" để luyện tiếp.`;
      }
    }

    grid.querySelectorAll(".tone-option-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (this.toneDrillState.answered) return;
        const chosenIdx = parseInt(btn.getAttribute("data-tone-idx"), 10);
        this.handleToneDrillAnswer(chosenIdx);
      });
    });
  }

  handleToneDrillAnswer(chosenIdx) {
    const set = TONE_DRILL_SETS[this.toneDrillState.setIndex];
    const targetIdx = this.toneDrillState.targetIndex;
    const target = set?.options[targetIdx];
    const chosen = set?.options[chosenIdx];
    if (!target || !chosen) return;

    this.toneDrillState.answered = true;
    this.toneDrillState.total += 1;
    const isCorrect = chosenIdx === targetIdx;
    if (isCorrect) this.toneDrillState.correct += 1;

    document.querySelectorAll("#toneDrillOptionsGrid .tone-option-btn").forEach(btn => {
      const idx = parseInt(btn.getAttribute("data-tone-idx"), 10);
      btn.disabled = true;
      if (idx === targetIdx) btn.classList.add("correct");
      else if (idx === chosenIdx && !isCorrect) btn.classList.add("wrong");
    });

    const scoreEl = document.getElementById("toneDrillScoreBadge");
    if (scoreEl) scoreEl.textContent = `Đúng: ${this.toneDrillState.correct} / ${this.toneDrillState.total}`;

    const feedbackEl = document.getElementById("toneDrillFeedback");
    if (feedbackEl) {
      feedbackEl.style.display = "block";
      feedbackEl.textContent = isCorrect
        ? `Chính xác! Đáp án là ${target.hanzi} (${target.pinyin} - ${target.toneLabel}: ${target.meaning}). +15 XP.`
        : `Chưa đúng. Âm vừa phát là ${target.hanzi} (${target.pinyin} - ${target.toneLabel}: ${target.meaning}), khác với ${chosen.hanzi} (${chosen.pinyin} - ${chosen.toneLabel}). Hãy bấm Nghe Chậm (0.75x) để so sánh!`;
    }

    if (isCorrect) {
      this.userManager.addXP(15, `Phân biệt thanh điệu: ${target.hanzi} (${target.pinyin})`);
      const res = this.userManager.recordDailyProgress("speech", 1);
      if (res?.rewardGranted) {
        this.showToast("Chúc mừng! Bạn đã hoàn thành Mục Tiêu Học Tập Hôm Nay (+50 XP)");
      }
      this.updateUserUI();
      this.renderDailyGoal();
    }

    if (!this.isRestoring) {
      this.progressStore.saveSpeechState({
        mode: "tone-drill",
        toneDrillState: { ...this.toneDrillState }
      });
      this.updateResumePointSafe({
        tabId: "tabSpeech",
        module: "speech",
        label: "Luyện nghe 4 thanh điệu",
        detail: `Đúng ${this.toneDrillState.correct}/${this.toneDrillState.total} câu`,
        targetId: set.id,
        subState: { mode: "tone-drill" }
      });
    }
  }

  renderSpeechTarget() {
    const item = VOCABULARY_DATA[this.speechTargetIndex];
    if (!item) return;

    document.getElementById("speechTargetHanzi").textContent = item.hanzi;
    document.getElementById("speechTargetPinyin").textContent = item.pinyin;
    document.getElementById("speechTargetHanViet").textContent = item.hanViet;

    const meaningEl = document.getElementById("speechTargetMeaning");
    if (meaningEl) {
      meaningEl.textContent = `[${item.partOfSpeech || 'Từ vựng'}] ${item.meaning}`;
    }

    const resultBox = document.getElementById("speechResultBox");
    if (resultBox) resultBox.style.display = "none";
  }

  renderSpeechResult(res) {
    const box = document.getElementById("speechResultBox");
    if (!box) return;
    box.style.display = "block";

    const badge = document.getElementById("speechMatchBadge");
    if (badge) {
      badge.textContent = `Độ khớp: ${res.similarity}%`;
      badge.className = `badge-tag ${res.isMatched ? 'badge-hsk' : 'badge-academic'}`;
    }

    document.getElementById("speechTranscriptLine").innerHTML = `
      Máy nghe nhận diện được: <strong>${res.transcript || '(Không rõ)'}</strong>
    `;
    document.getElementById("speechFeedbackText").textContent = res.feedback;
  }

  // ========================== TAB 6: PHÒNG THI CBT HSK ==========================
  initExamTab() {
    this.renderExamSuitesList();

    document.getElementById("btnSubmitExam")?.addEventListener("click", () => {
      if (this.activeExam) {
        if (confirm("Bạn có chắc chắn muốn nộp bài thi ngay bây giờ không?")) {
          this.activeExam.submit();
        }
      }
    });

    document.getElementById("btnBackToExams")?.addEventListener("click", () => {
      this.activeExam?.stop();
      this.activeExam = null;
      document.getElementById("examResultView").style.display = "none";
      document.getElementById("examActiveView").style.display = "none";
      document.getElementById("examSelectView").style.display = "block";
    });

    document.getElementById("btnGoToNextStage")?.addEventListener("click", () => {
      this.activeExam?.stop();
      this.activeExam = null;
      document.getElementById("examResultView").style.display = "none";
      document.getElementById("examActiveView").style.display = "none";
      document.getElementById("examSelectView").style.display = "block";
      this.switchTab("tabRoadmap");
    });
  }

  renderExamSuitesList() {
    const container = document.getElementById("examSuitesList");
    if (!container) return;

    container.innerHTML = EXAM_SUITES.map(exam => `
      <div class="vocab-card">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
            <span class="badge-tag badge-academic">${exam.level}</span>
            <span style="font-size: 0.8rem; color: var(--ink-muted); font-weight: 700;">Thời gian: ${exam.durationMinutes} Phút</span>
          </div>
          <h3 style="font-size: 1.15rem; font-weight: 800; margin-bottom: 8px;">${exam.title}</h3>
          <p style="font-size: 0.88rem; color: var(--ink-secondary); margin-bottom: 16px;">
            ${exam.description}
          </p>
          <div style="font-size: 0.82rem; color: var(--ink-muted); margin-bottom: 16px;">
            Số lượng: <strong>${exam.questions.length} câu hỏi</strong> | Điểm đạt: <strong>≥ ${exam.passScorePercent}%</strong>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-start-exam" data-id="${exam.id}">
          Vào Thi Ngay
        </button>
      </div>
    `).join("");

    container.querySelectorAll(".btn-start-exam").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const suite = EXAM_SUITES.find(s => s.id === id);
        if (suite) this.startExam(suite);
      });
    });
  }

  startExam(suiteOrId, draft = null) {
    const suite = typeof suiteOrId === "string"
      ? EXAM_SUITES.find(s => s.id === suiteOrId)
      : suiteOrId;
    if (!suite || !Array.isArray(suite.questions)) return;

    if (this.activeExam) {
      try { this.activeExam.stop(); } catch (_) {}
      this.activeExam = null;
    }

    document.getElementById("examSelectView").style.display = "none";
    document.getElementById("examResultView").style.display = "none";
    document.getElementById("examActiveView").style.display = "block";

    document.getElementById("activeExamTitle").textContent = suite.title;
    document.getElementById("activeExamLevel").textContent = suite.level;

    this.activeExam = new ExamRoom(suite, (result) => {
      this.handleExamCompleted(result);
    });

    if (draft && draft.examId === suite.id) {
      if (draft.answers && typeof draft.answers === "object") {
        this.activeExam.answers = { ...draft.answers };
      }
      if (typeof draft.timeRemaining === "number" && Number.isFinite(draft.timeRemaining)) {
        this.activeExam.timeRemaining = Math.max(1, draft.timeRemaining);
      }
    }

    const timerEl = document.getElementById("examTimerDisplay");
    if (timerEl) timerEl.textContent = this.activeExam.formatTime(this.activeExam.timeRemaining);

    this.activeExam.start((remainingSecs) => {
      if (timerEl) timerEl.textContent = this.activeExam.formatTime(remainingSecs);
      if (
        !this.isRestoring &&
        remainingSecs > 0 &&
        remainingSecs % 5 === 0 &&
        this.activeExam &&
        !this.activeExam.isSubmitted
      ) {
        this.progressStore.saveExamDraft({
          examId: suite.id,
          answers: { ...this.activeExam.answers },
          timeRemaining: remainingSecs
        });
      }
    });

    this.renderExamQuestions(suite.questions, this.activeExam.answers);

    if (!this.isRestoring) {
      const answeredCount = Object.keys(this.activeExam.answers).length;
      this.progressStore.saveExamDraft({
        examId: suite.id,
        answers: { ...this.activeExam.answers },
        timeRemaining: this.activeExam.timeRemaining,
        startedAt: draft?.startedAt
      });
      this.updateResumePointSafe({
        tabId: "tabExam",
        module: "exam",
        label: `Đang thi: ${suite.title}`,
        detail: `Đã trả lời ${answeredCount}/${suite.questions.length} câu`,
        targetId: suite.id
      });
    }
  }

  renderExamQuestions(questions, existingAnswers = {}) {
    const container = document.getElementById("examQuestionsContainer");
    if (!container) return;

    container.innerHTML = questions.map((q, qIndex) => {
      if (q.type === "choice") {
        const chosenOpt = existingAnswers[q.id];
        return `
          <div class="question-card" data-qid="${q.id}">
            <div class="question-title">
              <strong>Câu ${qIndex + 1}:</strong> ${q.prompt}
            </div>
            <div class="option-list">
              ${q.options.map((opt, optIdx) => `
                <button type="button" class="option-btn ${chosenOpt === optIdx ? 'selected' : ''}" data-qid="${q.id}" data-opt="${optIdx}">
                  <span style="font-weight: 800;">${String.fromCharCode(65 + optIdx)}.</span>
                  <span>${opt.text}</span>
                </button>
              `).join("")}
            </div>
          </div>
        `;
      } else if (q.type === "reorder") {
        const savedOrder = Array.isArray(existingAnswers[q.id]) ? existingAnswers[q.id] : [];
        return `
          <div class="question-card" data-qid="${q.id}">
            <div class="question-title">
              <strong>Câu ${qIndex + 1}:</strong> ${q.prompt}
            </div>
            <p style="font-size: 0.85rem; color: var(--ink-muted); margin-bottom: 12px;">Bấm chọn các cụm từ theo đúng thứ tự câu:</p>
            <div class="reorder-pool" style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;" data-qid="${q.id}">
              ${q.items.map((item, itemIdx) => {
                const used = savedOrder.includes(itemIdx);
                return `
                  <button type="button" class="btn btn-secondary btn-sm btn-reorder-item" data-idx="${itemIdx}" style="${used ? 'opacity: 0.4; pointer-events: none;' : ''}">
                    ${item}
                  </button>
                `;
              }).join("")}
            </div>
            <div class="reorder-selected" style="min-height: 44px; background-color: var(--surface-alt); border-radius: var(--radius-md); padding: 10px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center;" data-qid="${q.id}">
              ${savedOrder.length > 0
                ? savedOrder.map(i => `<span class="badge-tag badge-academic" style="font-size: 0.85rem;">${q.items[i]}</span>`).join(" ")
                : '<span style="font-size: 0.8rem; color: var(--ink-muted);">Thứ tự đã chọn: (Trống)</span>'
              }
            </div>
          </div>
        `;
      }
      return "";
    }).join("");

    const saveDraftFromActive = () => {
      if (!this.activeExam || this.isRestoring) return;
      const suite = this.activeExam.exam;
      this.progressStore.saveExamDraft({
        examId: suite.id,
        answers: { ...this.activeExam.answers },
        timeRemaining: this.activeExam.timeRemaining
      });
      const answeredCount = Object.keys(this.activeExam.answers).length;
      this.updateResumePointSafe({
        tabId: "tabExam",
        module: "exam",
        label: `Đang thi: ${suite.title}`,
        detail: `Đã trả lời ${answeredCount}/${suite.questions.length} câu`,
        targetId: suite.id
      });
    };

    container.querySelectorAll(".option-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-qid");
        const opt = parseInt(btn.getAttribute("data-opt"), 10);
        this.activeExam.setAnswer(qid, opt);

        container.querySelectorAll(`.option-btn[data-qid="${qid}"]`).forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        saveDraftFromActive();
      });
    });

    container.querySelectorAll(".reorder-pool").forEach(pool => {
      const qid = pool.getAttribute("data-qid");
      const selectedBox = container.querySelector(`.reorder-selected[data-qid="${qid}"]`);
      const existingOrder = this.activeExam?.answers?.[qid];
      let userOrder = Array.isArray(existingOrder) ? [...existingOrder] : [];

      pool.querySelectorAll(".btn-reorder-item").forEach(itemBtn => {
        itemBtn.addEventListener("click", () => {
          const idx = parseInt(itemBtn.getAttribute("data-idx"), 10);
          if (!userOrder.includes(idx)) {
            userOrder.push(idx);
            itemBtn.style.opacity = "0.4";
            itemBtn.style.pointerEvents = "none";
            this.activeExam.setAnswer(qid, [...userOrder]);

            const q = this.activeExam.exam.questions.find(item => item.id === qid);
            selectedBox.innerHTML = userOrder.map(i => `
              <span class="badge-tag badge-academic" style="font-size: 0.85rem;">${q.items[i]}</span>
            `).join(" ");
            saveDraftFromActive();
          }
        });
      });
    });
  }

  handleExamCompleted(result) {
    document.getElementById("examActiveView").style.display = "none";
    document.getElementById("examResultView").style.display = "block";

    const userName = this.userManager.currentUser?.name || "Học Viên tiengtrungdema";
    document.getElementById("certStudentName").textContent = userName;
    document.getElementById("certExamTitle").textContent = result.examTitle;
    document.getElementById("certExamLevel").textContent = result.level;
    document.getElementById("certExamScore").textContent = `${result.scorePercent}% (${result.correctCount}/${result.totalQuestions} Câu)`;
    document.getElementById("certExamStatus").textContent = result.isPassed ? "ĐẠT (PASSED)" : "CHƯA ĐẠT (RETAKE REQUIRED)";
    document.getElementById("certExamStatus").style.color = result.isPassed ? "var(--success)" : "var(--danger)";
    document.getElementById("certExamHash").textContent = result.certCode;

    // Xác định xem đề thi này có thuộc chặng nào không trước khi giải phóng activeExam
    const stageKey = this.activeExam?.exam?.stageKey || result.stageKey || "";
    result.stageKey = stageKey;

    this.progressStore.clearExamDraft();
    this.activeExam = null;

    let promoResult = null;
    const alertEl = document.getElementById("examGraduationAlert");
    const nextStageBtn = document.getElementById("btnGoToNextStage");

    if (result.isPassed && stageKey) {
      promoResult = this.userManager.promoteStage(stageKey);
      if (alertEl) {
        alertEl.style.display = "block";
        alertEl.innerHTML = `
          <div class="graduation-banner">
            <h3 style="margin: 0 0 8px 0; color: var(--success); font-size: 1.35rem; font-weight: 900;">
              XUẤT SẮC VƯỢT QUA BÀI TEST ĐÁNH GIÁ NÂNG CẤP!
            </h3>
            <p style="margin: 0 0 14px 0; font-size: 0.95rem; color: var(--ink-secondary); line-height: 1.6;">
              ${promoResult?.graduatedAll ? 'Xin chúc mừng! Bạn đã hoàn thành xuất sắc toàn bộ các chặng trong lộ trình Tiếng Trung Học Thuật Chuyên Sâu.' : `Bạn đã mở khóa thành công <strong>${promoResult?.nextStageName}</strong> và được cộng thưởng <strong>+100 XP</strong> danh dự!`}
            </p>
          </div>
        `;
      }
      if (nextStageBtn) {
        nextStageBtn.style.display = "inline-block";
        nextStageBtn.textContent = promoResult?.graduatedAll ? "Xem Lại Toàn Bộ Lộ Trình" : `Đi Đến ${promoResult?.nextStageName}`;
      }
      this.showToast(`Chúc mừng! Bạn đã vượt qua bài test và được nâng cấp lộ trình!`);
    } else if (!result.isPassed && stageKey) {
      if (alertEl) {
        alertEl.style.display = "block";
        alertEl.innerHTML = `
          <div style="background: rgba(239, 68, 68, 0.1); border: 2px solid var(--danger); border-radius: var(--radius-lg); padding: 20px 24px; text-align: center;">
            <h3 style="margin: 0 0 6px 0; color: var(--danger); font-size: 1.2rem; font-weight: 900;">
              CHƯA ĐẠT ĐIỂM NÂNG CẤP LỘ TRÌNH (CẦN >= 70%)
            </h3>
            <p style="margin: 0; font-size: 0.9rem; color: var(--ink-secondary); line-height: 1.5;">
              Điểm số hiện tại của bạn là <strong>${result.scorePercent}%</strong>. Đừng lo lắng! Hãy xem lại giải thích chi tiết các câu sai bên dưới, ôn tập lại bài học rồi làm lại bài test để nâng cấp nhé.
            </p>
          </div>
        `;
      }
      if (nextStageBtn) nextStageBtn.style.display = "none";
    } else {
      if (alertEl) alertEl.style.display = "none";
      if (nextStageBtn) nextStageBtn.style.display = "none";
    }

    this.userManager.recordExam(result);
    this.updateUserUI();
    this.updateResumePointSafe({
      tabId: "tabExam",
      module: "examResult",
      label: result.examTitle,
      detail: `Kết quả: ${result.scorePercent}% (${result.correctCount}/${result.totalQuestions})`,
      targetId: stageKey || null
    });

    const reviewContainer = document.getElementById("examReviewContainer");
    if (reviewContainer) {
      reviewContainer.innerHTML = `
        <h3 style="font-weight: 800; margin-bottom: 16px;">Chi Tiết Giải Thích Từng Câu Hỏi:</h3>
        ${result.details.map((d, idx) => `
          <div class="question-card" style="border-left: 4px solid ${d.isCorrect ? 'var(--success)' : 'var(--danger)'};">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <strong>Câu ${idx + 1}: ${d.question.prompt}</strong>
              <span class="badge-tag" style="background-color: ${d.isCorrect ? 'var(--success-soft)' : 'var(--primary-soft)'}; color: ${d.isCorrect ? 'var(--success)' : 'var(--danger)'}; font-weight: 800;">
                ${d.isCorrect ? 'Đúng' : 'Sai'}
              </span>
            </div>
            <div style="font-size: 0.88rem; color: var(--ink-secondary); background-color: var(--surface-alt); padding: 12px; border-radius: var(--radius-sm); margin-top: 8px;">
              <strong>Giải thích:</strong> ${d.explanation}
            </div>
          </div>
        `).join("")}
      `;
    }
  }

  // ========================== ROADMAP INTERACTIVE LESSONS ==========================
  initLessonRunner() {
    const modal = document.getElementById("roadmapLessonModal");
    const bodyEl = document.getElementById("lessonModalBody");
    const statusEl = document.getElementById("lessonAutoSaveStatus");

    const closeLessonModalWithSave = () => {
      const stageKey = this.currentLessonStage || "stage1";
      const lesson = ROADMAP_LESSONS[stageKey];
      const scrollTop = bodyEl?.scrollTop || 0;
      const saved = this.progressStore.saveLessonProgress(stageKey, {
        scrollTop,
        activeSectionIndex: this.currentLessonSectionIndex || 0
      });
      if (lesson) {
        this.updateResumePointSafe({
          tabId: "tabRoadmap",
          module: "roadmapLesson",
          label: `${lesson.badge} - ${lesson.title}`,
          detail: `Mục ${(saved?.activeSectionIndex ?? 0) + 1}/${lesson.sections.length}`,
          targetId: stageKey,
          subState: {
            isOpen: false,
            activeSectionIndex: saved?.activeSectionIndex ?? 0,
            scrollTop
          }
        });
      }
      if (modal) modal.style.display = "none";
      this.renderRoadmap();
    };

    document.getElementById("btnCloseLessonModal")?.addEventListener("click", closeLessonModalWithSave);
    document.getElementById("btnCancelLesson")?.addEventListener("click", closeLessonModalWithSave);

    if (bodyEl) {
      bodyEl.addEventListener("scroll", () => {
        if (this._restoringLessonScroll || !modal || modal.style.display === "none") return;
        clearTimeout(this._lessonScrollTimer);
        this._lessonScrollTimer = setTimeout(() => {
          if (this._restoringLessonScroll || !modal || modal.style.display === "none") return;
          const stageKey = this.currentLessonStage || "stage1";
          const lesson = ROADMAP_LESSONS[stageKey];
          if (!lesson) return;

          const scrollTop = bodyEl.scrollTop || 0;
          let visibleIdx = this.currentLessonSectionIndex || 0;
          if (Date.now() >= (this._suppressLessonScrollUntil || 0)) {
            const boxes = Array.from(bodyEl.querySelectorAll(".lesson-section-box[data-sidx]"));
            if (boxes.length > 0 && bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 16) {
              const lastIdx = parseInt(boxes[boxes.length - 1].getAttribute("data-sidx"), 10);
              visibleIdx = Number.isNaN(lastIdx) ? (boxes.length - 1) : lastIdx;
            } else {
              visibleIdx = 0;
              for (const box of boxes) {
                if (box.offsetTop - bodyEl.offsetTop <= scrollTop + 60) {
                  const parsedIdx = parseInt(box.getAttribute("data-sidx"), 10);
                  visibleIdx = Number.isNaN(parsedIdx) ? 0 : parsedIdx;
                }
              }
            }
            this.currentLessonSectionIndex = visibleIdx;
            bodyEl.querySelectorAll(".lesson-section-nav .subbar-btn").forEach(btn => {
              btn.classList.toggle("active", parseInt(btn.getAttribute("data-sidx"), 10) === visibleIdx);
            });
          }

          this.progressStore.saveLessonProgress(stageKey, {
            scrollTop,
            activeSectionIndex: visibleIdx,
            visitedSections: [visibleIdx]
          });
          this.updateResumePointSafe({
            tabId: "tabRoadmap",
            module: "roadmapLesson",
            label: `${lesson.badge} - ${lesson.title}`,
            detail: `Mục ${visibleIdx + 1}/${lesson.sections.length}`,
            targetId: stageKey,
            subState: {
              isOpen: true,
              activeSectionIndex: visibleIdx,
              scrollTop
            }
          });
          if (statusEl) statusEl.textContent = "Đã tự động lưu vị trí đọc";
        }, 50);
      });
    }

    document.getElementById("btnFinishLesson")?.addEventListener("click", () => {
      const stageKey = this.currentLessonStage || "stage1";
      const lesson = ROADMAP_LESSONS[stageKey];
      if (!lesson) return;

      const scrollTop = bodyEl?.scrollTop || 0;
      const stage = this.userManager.completeStageLesson(stageKey);
      this.progressStore.saveLessonProgress(stageKey, {
        completed: true,
        scrollTop,
        activeSectionIndex: this.currentLessonSectionIndex || 0
      });
      this.updateResumePointSafe({
        tabId: "tabRoadmap",
        module: "roadmapLesson",
        label: `${lesson.badge} - ${lesson.title}`,
        detail: "Đã hoàn thành bài học",
        targetId: stageKey,
        subState: {
          isOpen: false,
          activeSectionIndex: this.currentLessonSectionIndex || 0,
          scrollTop
        }
      });
      this.updateUserUI();
      if (modal) modal.style.display = "none";
      this.showToast(`Xuất sắc! Bạn đã hoàn thành toàn bộ bài tập của [${stage?.name || 'chặng này'}]. Trạng thái bài test nâng cấp đã sẵn sàng!`);
    });
  }

  openStageLesson(stageKey, { restore = true } = {}) {
    const lesson = ROADMAP_LESSONS[stageKey];
    if (!lesson) return;
    this.currentLessonStage = stageKey;

    const modal = document.getElementById("roadmapLessonModal");
    const badgeEl = document.getElementById("lessonStageBadge");
    const titleEl = document.getElementById("lessonStageTitle");
    const bodyEl = document.getElementById("lessonModalBody");
    const finishBtn = document.getElementById("btnFinishLesson");
    const statusEl = document.getElementById("lessonAutoSaveStatus");

    const saved = restore ? this.progressStore.getLessonProgress(stageKey) : null;
    const savedQuizAnswers = saved?.quizAnswers || {};
    const activeSectionIndex = Math.min(
      Math.max(0, lesson.sections.length - 1),
      Math.max(0, saved?.activeSectionIndex ?? 0)
    );
    this.currentLessonSectionIndex = activeSectionIndex;

    if (badgeEl) badgeEl.textContent = lesson.badge;
    if (titleEl) titleEl.textContent = lesson.title;
    if (finishBtn) finishBtn.textContent = `Hoàn Thành Bài Học (+${lesson.xpReward} XP)`;
    if (statusEl) statusEl.textContent = saved ? "Đã khôi phục vị trí học gần nhất" : "Tự động lưu tiến trình";

    if (bodyEl) {
      this._restoringLessonScroll = true;
      const sectionNavHtml = `
        <div class="study-subbar lesson-section-nav" style="justify-content: flex-start; margin-bottom: 4px;">
          <span class="subbar-label">Mục bài học:</span>
          ${lesson.sections.map((_, sIdx) => `
            <button type="button" class="subbar-btn ${sIdx === activeSectionIndex ? 'active' : ''}" data-sidx="${sIdx}">
              Mục ${sIdx + 1}
            </button>
          `).join("")}
        </div>
      `;

      bodyEl.innerHTML = sectionNavHtml + lesson.sections.map((sec, sIdx) => {
        let secHtml = `
          <div class="lesson-section-box" data-sidx="${sIdx}">
            <div class="lesson-section-title">${sec.title}</div>
            ${sec.content ? `<div style="font-size: 0.92rem; color: var(--ink-secondary); line-height: 1.6;">${sec.content}</div>` : ''}
        `;

        if (sec.vocabList && sec.vocabList.length > 0) {
          secHtml += `<div style="margin-top: 10px;">` + sec.vocabList.map(v => `
            <div class="lesson-vocab-item">
              <div>
                <span class="hanzi-main hanzi-font" style="font-size: 1.3rem; margin-right: 8px;">${v.hanzi}</span>
                <span style="font-size: 0.95rem; font-weight: 700; color: var(--primary); margin-right: 8px;">${v.pinyin}</span>
                <span style="font-size: 0.85rem; color: var(--ink-muted);">${v.mean}</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm btn-lesson-speak" data-text="${v.hanzi}" title="Nghe phát âm chuẩn">
                Nghe
              </button>
            </div>
          `).join("") + `</div>`;
        }

        if (sec.quiz) {
          const savedChoice = savedQuizAnswers[String(sIdx)];
          const hasSavedAnswer = typeof savedChoice === "number";
          secHtml += `
            <div style="margin-top: 14px; background: var(--surface); padding: 14px; border-radius: var(--radius-sm); border: 1px solid var(--border);">
              <div style="font-weight: 800; font-size: 0.92rem; margin-bottom: 10px; color: var(--ink);">${sec.quiz.question}</div>
              <div class="lesson-quiz-options" data-sidx="${sIdx}">
                ${sec.quiz.options.map((opt, oIdx) => {
                  let extraClass = "";
                  if (hasSavedAnswer) {
                    if (opt.correct) extraClass = " correct";
                    else if (savedChoice === oIdx) extraClass = " wrong";
                  }
                  return `
                    <button type="button" class="lesson-quiz-option${extraClass}" data-correct="${opt.correct}" data-oidx="${oIdx}" ${hasSavedAnswer ? "disabled" : ""}>
                      ${opt.text}
                    </button>
                  `;
                }).join("")}
              </div>
              <div class="lesson-quiz-explain" style="display: ${hasSavedAnswer ? 'block' : 'none'}; font-size: 0.84rem; color: var(--ink-secondary); margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border);">
                <strong>Giải thích:</strong> ${sec.quiz.explanation}
              </div>
            </div>
          `;
        }

        secHtml += `</div>`;
        return secHtml;
      }).join("");

      // Chuyển mục bài học nhanh (nhảy tức thì tới vị trí mục để tránh xung đột smooth-scroll với scroll-spy)
      bodyEl.querySelectorAll(".lesson-section-nav .subbar-btn").forEach(pill => {
        pill.addEventListener("click", () => {
          const sIdx = parseInt(pill.getAttribute("data-sidx"), 10) || 0;
          this.currentLessonSectionIndex = sIdx;
          this._suppressLessonScrollUntil = Date.now() + 90;
          bodyEl.querySelectorAll(".lesson-section-nav .subbar-btn").forEach(b => {
            b.classList.toggle("active", parseInt(b.getAttribute("data-sidx"), 10) === sIdx);
          });
          const boxes = Array.from(bodyEl.querySelectorAll(".lesson-section-box[data-sidx]"));
          const targetBox = bodyEl.querySelector(`.lesson-section-box[data-sidx="${sIdx}"]`);
          const maxScroll = Math.max(0, (bodyEl.scrollHeight || 0) - (bodyEl.clientHeight || 0));
          let targetTop = 0;
          if (sIdx === boxes.length - 1 && maxScroll > 0) {
            targetTop = maxScroll;
          } else if (targetBox) {
            targetTop = Math.min(maxScroll, Math.max(0, targetBox.offsetTop - bodyEl.offsetTop - 8));
          }
          bodyEl.scrollTop = targetTop;

          const scrollTop = bodyEl.scrollTop || 0;
          this.progressStore.saveLessonProgress(stageKey, {
            visitedSections: [sIdx],
            activeSectionIndex: sIdx,
            scrollTop
          });
          this.updateResumePointSafe({
            tabId: "tabRoadmap",
            module: "roadmapLesson",
            label: `${lesson.badge} - ${lesson.title}`,
            detail: `Mục ${sIdx + 1}/${lesson.sections.length}`,
            targetId: stageKey,
            subState: { isOpen: true, activeSectionIndex: sIdx, scrollTop }
          });
          if (statusEl) statusEl.textContent = "Đã tự động lưu mục đang học";
        });
      });

      // Gắn sự kiện phát âm cho thẻ Pinyin & từ vựng
      bodyEl.querySelectorAll(".pinyin-audio-chip[data-speak]").forEach(chip => {
        chip.addEventListener("click", () => {
          const txt = chip.getAttribute("data-speak");
          if (txt) this.speech.speak(txt);
        });
      });
      bodyEl.querySelectorAll(".btn-lesson-speak").forEach(btn => {
        btn.addEventListener("click", () => {
          const txt = btn.getAttribute("data-text");
          this.speech.speak(
            txt,
            () => { btn.textContent = "Đang đọc..."; },
            () => { btn.textContent = "Nghe"; }
          );
        });
      });

      // Gắn sự kiện trắc nghiệm
      bodyEl.querySelectorAll(".lesson-quiz-options").forEach(quizWrap => {
        const sIdx = parseInt(quizWrap.getAttribute("data-sidx"), 10) || 0;
        const explainEl = quizWrap.parentElement.querySelector(".lesson-quiz-explain");
        quizWrap.querySelectorAll(".lesson-quiz-option").forEach(optBtn => {
          optBtn.addEventListener("click", () => {
            const isCorrect = optBtn.getAttribute("data-correct") === "true";
            const oIdx = parseInt(optBtn.getAttribute("data-oidx"), 10);
            quizWrap.querySelectorAll(".lesson-quiz-option").forEach(b => {
              b.disabled = true;
              if (b.getAttribute("data-correct") === "true") b.classList.add("correct");
            });
            if (!isCorrect) {
              optBtn.classList.add("wrong");
            }
            if (explainEl) explainEl.style.display = "block";

            this.currentLessonSectionIndex = sIdx;
            const scrollTop = bodyEl.scrollTop || 0;
            this.progressStore.saveLessonProgress(stageKey, {
              visitedSections: [sIdx],
              activeSectionIndex: sIdx,
              quizAnswers: { [sIdx]: oIdx },
              scrollTop
            });
            this.updateResumePointSafe({
              tabId: "tabRoadmap",
              module: "roadmapLesson",
              label: `${lesson.badge} - ${lesson.title}`,
              detail: `Mục ${sIdx + 1}/${lesson.sections.length}`,
              targetId: stageKey,
              subState: { isOpen: true, activeSectionIndex: sIdx, scrollTop }
            });
            if (statusEl) statusEl.textContent = "Đã tự động lưu đáp án";
          });
        });
      });
    }

    if (!this.isRestoring) {
      this.progressStore.saveLessonProgress(stageKey, {
        visitedSections: [activeSectionIndex],
        activeSectionIndex
      });
      this.updateResumePointSafe({
        tabId: "tabRoadmap",
        module: "roadmapLesson",
        label: `${lesson.badge} - ${lesson.title}`,
        detail: `Mục ${activeSectionIndex + 1}/${lesson.sections.length}`,
        targetId: stageKey,
        subState: {
          isOpen: true,
          activeSectionIndex,
          scrollTop: saved?.scrollTop || 0
        }
      });
    }

    if (modal) modal.style.display = "flex";

    if (bodyEl) {
      this._suppressLessonScrollUntil = Date.now() + 550;
      const targetScrollTop = saved?.scrollTop || 0;
      bodyEl.scrollTop = targetScrollTop;
      const finishScrollRestore = () => {
        if (targetScrollTop > 0) {
          bodyEl.scrollTop = targetScrollTop;
        } else if (activeSectionIndex > 0) {
          bodyEl.querySelector(`.lesson-section-box[data-sidx="${activeSectionIndex}"]`)?.scrollIntoView({ block: "start" });
        }
        setTimeout(() => {
          this._restoringLessonScroll = false;
        }, 40);
      };
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(finishScrollRestore);
      } else {
        finishScrollRestore();
      }
    }
  }

  // ========================== USER GUIDE CONTROLLER ==========================
  initUserGuide() {
    const modal = document.getElementById("userGuideModal");
    document.getElementById("btnCloseUserGuideModal")?.addEventListener("click", () => {
      if (modal) modal.style.display = "none";
    });

    document.querySelectorAll(".guide-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".guide-tab-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const guideKey = btn.getAttribute("data-guide");
        this.renderUserGuideContent(guideKey);
      });
    });
  }

  renderUserGuideContent(guideKey) {
    const box = document.getElementById("guideContentBox");
    if (!box) return;

    const data = USER_GUIDE_DATA[guideKey] || USER_GUIDE_DATA.roadmap;
    box.innerHTML = `
      <h4>${data.title}</h4>
      ${data.content}
    `;
  }

  // ========================== TAB 7: HỒ SƠ & BẢO MẬT ==========================
  initProfileTab() {
    this.renderProfile();

    document.getElementById("btnExportUserBackup")?.addEventListener("click", () => {
      const dataStr = JSON.stringify(this.userManager.users, null, 2);
      const blob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tiengtrungdema-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast("Đã tải xuống file sao lưu hồ sơ JSON!");
    });

    const importInput = document.getElementById("btnImportUserBackupInput");
    if (importInput) {
      importInput.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
          try {
            const parsed = JSON.parse(evt.target.result);
            const validEntries = Array.isArray(parsed)
              ? parsed.filter(u => u && typeof u === "object" && !Array.isArray(u))
              : [];
            if (validEntries.length > 0) {
              this.stopActiveRuntimeTasks();
              const normalizedEntries = validEntries.map((u, idx) => {
                const base = this.userManager.createDefaultUser(
                  typeof u.name === "string" && u.name.trim() ? u.name : "Học Viên",
                  u.currentLevel || "level_0",
                  u.targetLevel || "target_hsk2",
                  u.avatar
                );
                return {
                  ...base,
                  ...u,
                  id: (typeof u.id === "string" && u.id.trim()) ? u.id : `user_import_${Date.now()}_${idx}`,
                  roadmap: this.userManager.normalizeRoadmap(u.roadmap, u.currentLevel || "level_0"),
                  srsCards: (u.srsCards && typeof u.srsCards === "object" && !Array.isArray(u.srsCards)) ? u.srsCards : base.srsCards,
                  notebook: Array.isArray(u.notebook) ? u.notebook : base.notebook,
                  examHistory: Array.isArray(u.examHistory) ? u.examHistory : base.examHistory,
                  activityLogs: Array.isArray(u.activityLogs) ? u.activityLogs : base.activityLogs
                };
              });
              this.userManager.users = normalizedEntries;
              this.userManager.saveUsers();
              this.userManager.users = this.userManager.loadUsers();
              this.userManager.currentUser = this.userManager.users[0] || this.userManager.createDefaultUser();
              this.userManager.currentUserId = this.userManager.currentUser.id;
              this.userManager.saveUsers();
              this.userManager.saveCurrentUserId();
              this.showToast("Đã khôi phục danh sách người dùng thành công!");
              this.updateUserUI();
              this.restoreUserSession();
              this.switchTab("tabRoadmap");
            } else {
              this.showToast("File sao lưu không hợp lệ.");
            }
          } catch (err) {
            this.showToast("Lỗi đọc file: " + err.message);
          }
        };
        reader.readAsText(file);
      });
    }
  }

  renderProfile() {
    const user = this.userManager.currentUser;
    if (!user) return;

    const displayAvatar = this.normalizeAvatar(user.avatar);
    document.getElementById("profileBigAvatar").textContent = displayAvatar;
    document.getElementById("profileBigName").textContent = user.name;
    const curTxt = LEVEL_LABELS[user.currentLevel] || user.currentLevel;
    const tgtTxt = TARGET_LABELS[user.targetLevel] || user.targetLevel;
    document.getElementById("profileBigTarget").textContent = `Trình độ: ${curTxt} -> Mục tiêu: ${tgtTxt}`;
    document.getElementById("profileCreatedAt").textContent = user.createdAt || "Hôm nay";

    const lvl = this.userManager.getLevelInfo();
    document.getElementById("profileLevelBadge").textContent = `Cấp ${lvl.level}: ${lvl.title}`;
    document.getElementById("profileXPVal").textContent = `${lvl.currentXP} / ${lvl.nextLevelXP} XP`;
    document.getElementById("profileProgressBar").style.width = `${lvl.progressPercent}%`;

    const statusEl = document.getElementById("profileRoadmapStatus");
    if (statusEl && user.roadmap) {
      const unlockedStages = Object.values(user.roadmap).filter(s => s && typeof s === "object" && s.unlocked);
      const activeStage = unlockedStages[unlockedStages.length - 1] || user.roadmap.stage1;
      if (activeStage) {
        const statusText = activeStage.passedTest ? "Đã Tốt Nghiệp Chặng" : (activeStage.readyForTest ? "Đã sẵn sàng thi nâng cấp" : `${activeStage.progress || 0}% tiến độ`);
        statusEl.innerHTML = `Đang học tại <strong>${activeStage.name}</strong> (${statusText}). Vượt qua các bài test nâng cấp để mở khóa chặng tiếp theo.`;
      }
    }

    const historyBody = document.getElementById("profileExamHistoryTableBody");
    if (historyBody) {
      if (user.examHistory.length === 0) {
        historyBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--ink-muted); padding: 18px;">Bạn chưa thực hiện bài thi thử CBT nào. Hãy vào tab "Phòng Thi CBT HSK" để làm bài thi đầu tiên!</td></tr>`;
      } else {
        historyBody.innerHTML = user.examHistory.map(h => `
          <tr>
            <td>${h.date}</td>
            <td><strong>${h.examTitle}</strong></td>
            <td><strong style="color: ${h.isPassed ? 'var(--success)' : 'var(--danger)'};">${h.scorePercent}% (${h.correctCount}/${h.totalQuestions})</strong></td>
            <td><span class="badge-tag ${h.isPassed ? 'badge-hsk' : 'badge-academic'}">${h.isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}</span></td>
          </tr>
        `).join("");
      }
    }

    const logsList = document.getElementById("profileActivityLogsList");
    if (logsList) {
      if (user.activityLogs.length === 0) {
        logsList.innerHTML = `<div class="activity-log-item" style="color: var(--ink-muted);">Chưa có hoạt động nào được ghi nhận.</div>`;
      } else {
        logsList.innerHTML = user.activityLogs.map(log => `
          <div class="activity-log-item">
            <div>
              <strong>${log.action}</strong>
              <div style="font-size: 0.75rem; color: var(--ink-muted);">${log.timestamp}</div>
            </div>
            <span class="badge-tag badge-hsk">+${log.xpEarned} XP</span>
          </div>
        `).join("");
      }
    }
  }

  // ========================== MULTI-DEVICE OPTIMIZATIONS (MOBILE / IPAD / LAPTOP) ==========================
  initMobileBottomNav() {
    // Điều hướng nhanh bằng thanh Bottom Nav ngón tay cái trên điện thoại
    document.querySelectorAll(".mobile-nav-btn[data-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-tab");
        if (targetId) this.switchTab(targetId);
      });
    });

    const menuModal = document.getElementById("mobileMenuModal");
    const openMenuBtn = document.getElementById("btnOpenMobileMenu");
    const closeMenuBtn = document.getElementById("btnCloseMobileMenu");

    openMenuBtn?.addEventListener("click", () => {
      if (menuModal) menuModal.style.display = "flex";
    });

    closeMenuBtn?.addEventListener("click", () => {
      if (menuModal) menuModal.style.display = "none";
    });

    menuModal?.addEventListener("click", (e) => {
      if (e.target === menuModal) menuModal.style.display = "none";
    });

    // Các mục chức năng mở rộng trong Menu di động
    document.querySelectorAll(".mobile-menu-item[data-tab]").forEach(item => {
      item.addEventListener("click", () => {
        const targetId = item.getAttribute("data-tab");
        if (menuModal) menuModal.style.display = "none";
        if (targetId) this.switchTab(targetId);
      });
    });

    document.getElementById("btnMobileGuide")?.addEventListener("click", () => {
      if (menuModal) menuModal.style.display = "none";
      const guideModal = document.getElementById("userGuideModal");
      if (guideModal) guideModal.style.display = "flex";
      this.renderUserGuideContent("roadmap");
    });

    document.getElementById("btnMobileTheme")?.addEventListener("click", () => {
      if (menuModal) menuModal.style.display = "none";
      document.getElementById("btnToggleTheme")?.click();
    });
  }

  initKeyboardShortcuts() {
    const shortcutsModal = document.getElementById("shortcutsModal");
    document.getElementById("btnOpenShortcuts")?.addEventListener("click", () => {
      this.openShortcutsModal();
    });

    document.getElementById("btnCloseShortcutsModal")?.addEventListener("click", () => {
      if (shortcutsModal) shortcutsModal.style.display = "none";
    });

    shortcutsModal?.addEventListener("click", (e) => {
      if (e.target === shortcutsModal) shortcutsModal.style.display = "none";
    });

    window.addEventListener("keydown", (e) => {
      // Bỏ qua khi người dùng đang nhập văn bản trong ô input, textarea hoặc select
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") {
        if (e.key === "Escape") {
          document.activeElement.blur();
        }
        return;
      }

      const activeTabPane = document.querySelector(".tab-pane.active");
      const activeTabId = activeTabPane ? activeTabPane.id : "";

      // Phím tắt tìm kiếm tức thì: "/"
      if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        this.switchTab("tabVocab");
        const searchInput = document.getElementById("vocabSearchInput");
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
        return;
      }

      // Phím tắt mở bảng tra cứu phím tắt: "?"
      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        this.openShortcutsModal();
        return;
      }

      // Phím tắt chuyển nhanh Tab 1-7: Alt + 1..7
      if (e.altKey && e.key >= "1" && e.key <= "7") {
        e.preventDefault();
        const tabList = ["tabRoadmap", "tabVocab", "tabSRS", "tabWriting", "tabSpeech", "tabExam", "tabProfile"];
        const target = tabList[parseInt(e.key, 10) - 1];
        if (target) this.switchTab(target);
        return;
      }

      // Phím tắt trên Tab Flashcards (SRS SM-2)
      if (activeTabId === "tabSRS") {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          document.getElementById("flashcardWrap")?.click();
          return;
        }
        if (["1", "2", "3", "4"].includes(e.key)) {
          e.preventDefault();
          const rating = parseInt(e.key, 10) - 1;
          this.handleSRSReview(rating);
          return;
        }
        if (e.key.toLowerCase() === "p" || e.key.toLowerCase() === "a") {
          e.preventDefault();
          document.getElementById("btnSpeakCard")?.click();
          return;
        }
      }

      // Phím tắt trên Tab Luyện Viết
      if (activeTabId === "tabWriting" && this.writingCanvas) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          this.writingCanvas.undo();
          return;
        }
        if (e.key === "Delete" || e.key.toLowerCase() === "c") {
          e.preventDefault();
          this.writingCanvas.clear();
          return;
        }
        if (e.key.toLowerCase() === "g") {
          e.preventDefault();
          document.getElementById("btnToggleGhost")?.click();
          return;
        }
        if (e.key.toLowerCase() === "m") {
          e.preventDefault();
          document.getElementById("btnToggleGrid")?.click();
          return;
        }
        if (e.key.toLowerCase() === "b") {
          e.preventDefault();
          const pens = ["ballpoint", "gel", "fountain", "brush"];
          const curIdx = pens.indexOf(this.writingCanvas.penType);
          const nextPen = pens[(curIdx + 1) % pens.length];
          const targetBtn = document.querySelector(`.btn-pen-type[data-pen="${nextPen}"]`);
          targetBtn?.click();
          return;
        }
        if (e.key.toLowerCase() === "f") {
          e.preventDefault();
          this.toggleCanvasExpanded();
          return;
        }
        if (e.key.toLowerCase() === "p") {
          e.preventDefault();
          document.getElementById("btnSpeakWritingChar")?.click();
          return;
        }
      }
    });
  }

  openShortcutsModal() {
    const modal = document.getElementById("shortcutsModal");
    if (modal) modal.style.display = "flex";
  }

  // ========================== CỔNG QUẢN TRỊ & THEO DÕI GIÁO VIÊN ==========================
  initTeacherPortal() {
    const authModal = document.getElementById("teacherAuthModal");
    const dashModal = document.getElementById("teacherDashboardModal");
    const authForm = document.getElementById("teacherAuthForm");
    const pinInput = document.getElementById("inputTeacherPin");

    const openAuth = () => {
      if (pinInput) pinInput.value = "";
      if (authModal) authModal.style.display = "flex";
      setTimeout(() => pinInput?.focus(), 100);
    };

    document.getElementById("btnOpenTeacherPortal")?.addEventListener("click", openAuth);
    document.getElementById("btnOpenTeacherPortalFromProfile")?.addEventListener("click", openAuth);
    document.getElementById("btnCloseTeacherAuthModal")?.addEventListener("click", () => {
      if (authModal) authModal.style.display = "none";
    });

    authForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const pin = pinInput?.value || "";
      if (this.userManager.verifyAdminPin(pin)) {
        if (authModal) authModal.style.display = "none";
        if (dashModal) dashModal.style.display = "flex";
        this.renderTeacherDashboard();
        this.showToast("Đã mở Bảng Quản Trị Giáo Viên thành công!");
      } else {
        this.showToast("Mã PIN Giáo Viên không chính xác!");
        if (pinInput) {
          pinInput.value = "";
          pinInput.focus();
        }
      }
    });

    document.getElementById("btnCloseTeacherDashboardModal")?.addEventListener("click", () => {
      if (dashModal) dashModal.style.display = "none";
    });

    // Search and filter
    document.getElementById("teacherSearchInput")?.addEventListener("input", () => {
      this.renderTeacherDashboard();
    });
    document.getElementById("teacherFilterTarget")?.addEventListener("change", () => {
      this.renderTeacherDashboard();
    });

    // Export CSV
    document.getElementById("btnTeacherExportCSV")?.addEventListener("click", () => {
      const csvStr = this.userManager.exportStudentsToCSV();
      const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tiengtrungdema-danh-sach-hoc-vien-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast("Đã xuất file Excel (CSV) danh sách cả lớp!");
    });

    // Import student code
    document.getElementById("btnTeacherImportCode")?.addEventListener("click", () => {
      const code = prompt("Dán Mã Tiến Độ do học viên gửi (Bắt đầu bằng TTDM-SYNC-...):");
      if (!code) return;
      const res = this.userManager.importStudentProgressCode(code);
      if (res.success) {
        this.showToast(`Đã nạp thành công tiến độ của học viên: ${res.studentName}!`);
        this.renderTeacherDashboard();
      } else {
        alert(res.message);
      }
    });

    // Change PIN
    document.getElementById("btnTeacherChangePin")?.addEventListener("click", () => {
      const oldPin = prompt("Nhập mã PIN Giáo Viên hiện tại:");
      if (!oldPin) return;
      const newPin = prompt("Nhập mã PIN mới (ít nhất 4 ký tự):");
      if (!newPin) return;
      const res = this.userManager.changeAdminPin(oldPin, newPin);
      if (res.success) {
        this.showToast(res.message);
      } else {
        alert(res.message);
      }
    });

    // Cloud settings
    const cloudModal = document.getElementById("teacherCloudModal");
    const webhookInput = document.getElementById("inputTeacherWebhook");
    document.getElementById("btnTeacherCloudSettings")?.addEventListener("click", () => {
      if (webhookInput) webhookInput.value = this.userManager.getCloudSyncWebhook() || "";
      if (cloudModal) cloudModal.style.display = "flex";
    });
    document.getElementById("btnCloseTeacherCloudModal")?.addEventListener("click", () => {
      if (cloudModal) cloudModal.style.display = "none";
    });
    document.getElementById("btnCancelTeacherCloud")?.addEventListener("click", () => {
      if (cloudModal) cloudModal.style.display = "none";
    });
    document.getElementById("btnSaveTeacherCloud")?.addEventListener("click", () => {
      const url = webhookInput?.value || "";
      this.userManager.setCloudSyncWebhook(url);
      if (cloudModal) cloudModal.style.display = "none";
      this.showToast("Đã lưu thiết lập đồng bộ Google Sheets!");
    });

    // Student share progress modal
    const shareModal = document.getElementById("studentShareModal");
    const shareTextarea = document.getElementById("studentShareTextarea");
    let currentShareObj = null;

    document.getElementById("btnShareStudentProgress")?.addEventListener("click", () => {
      currentShareObj = this.userManager.generateStudentProgressCode();
      if (!currentShareObj) return;
      if (shareTextarea) shareTextarea.value = currentShareObj.summaryText;
      if (shareModal) shareModal.style.display = "flex";
    });

    document.getElementById("btnCloseStudentShareModal")?.addEventListener("click", () => {
      if (shareModal) shareModal.style.display = "none";
    });

    document.getElementById("btnCopyStudentCodeOnly")?.addEventListener("click", () => {
      if (currentShareObj && currentShareObj.code) {
        navigator.clipboard.writeText(currentShareObj.code).then(() => {
          this.showToast("Đã sao chép mã đồng bộ vào bộ nhớ tạm!");
        }).catch(() => {
          shareTextarea.select();
          document.execCommand("copy");
          this.showToast("Đã sao chép mã!");
        });
      }
    });

    document.getElementById("btnCopyStudentFullReport")?.addEventListener("click", () => {
      if (currentShareObj && currentShareObj.summaryText) {
        navigator.clipboard.writeText(currentShareObj.summaryText).then(() => {
          this.showToast("Đã sao chép toàn bộ báo cáo gửi qua Zalo!");
        }).catch(() => {
          shareTextarea.select();
          document.execCommand("copy");
          this.showToast("Đã sao chép báo cáo!");
        });
      }
    });

    // Student detail modal close
    document.getElementById("btnCloseStudentDetailModal")?.addEventListener("click", () => {
      const detailModal = document.getElementById("teacherStudentDetailModal");
      if (detailModal) detailModal.style.display = "none";
    });
  }

  renderTeacherDashboard() {
    const list = this.userManager.getAllStudentsOverview();
    const searchVal = (document.getElementById("teacherSearchInput")?.value || "").trim().toLowerCase();
    const targetFilter = document.getElementById("teacherFilterTarget")?.value || "all";

    // Stats
    const totalStudents = list.length;
    const totalXP = list.reduce((acc, s) => acc + (s.xp || 0), 0);
    const totalExams = list.reduce((acc, s) => acc + (s.examsCount || 0), 0);
    const topStudent = [...list].sort((a, b) => (b.xp || 0) - (a.xp || 0))[0];

    const statTotalEl = document.getElementById("teacherStatTotalStudents");
    const statXpEl = document.getElementById("teacherStatTotalXP");
    const statExamsEl = document.getElementById("teacherStatTotalExams");
    const statTopEl = document.getElementById("teacherStatTopStudent");

    if (statTotalEl) statTotalEl.textContent = totalStudents;
    if (statXpEl) statXpEl.textContent = totalXP.toLocaleString() + " XP";
    if (statExamsEl) statExamsEl.textContent = totalExams;
    if (statTopEl) {
      statTopEl.textContent = topStudent ? `${this.normalizeAvatar(topStudent.avatar)} ${topStudent.name} (${topStudent.xp} XP)` : "Chưa có";
    }

    // Filter
    const filtered = list.filter(s => {
      const matchName = s.name.toLowerCase().includes(searchVal);
      const matchTarget = targetFilter === "all" || s.targetLevel === targetFilter;
      return matchName && matchTarget;
    });

    const tbody = document.getElementById("teacherStudentsTableBody");
    if (!tbody) return;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 24px; color: var(--ink-muted);">Không tìm thấy học viên nào phù hợp</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((s, idx) => {
      const sealAvatar = this.normalizeAvatar(s.avatar);
      return `
        <tr>
          <td style="font-weight: 700; color: var(--ink-muted);">${idx + 1}</td>
          <td>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="user-avatar-circle kaiti-font" style="width: 30px; height: 30px; font-size: 1rem;">${sealAvatar}</span>
              <div>
                <strong style="color: var(--ink-base);">${s.name}</strong>
                <div style="font-size: 0.72rem; color: var(--ink-muted);">ID: ${s.id.slice(-6)}</div>
              </div>
            </div>
          </td>
          <td>
            <div style="font-size: 0.8rem; font-weight: 600;">${s.targetLevelLabel}</div>
            <div style="font-size: 0.72rem; color: var(--ink-muted);">${s.currentLevelLabel}</div>
          </td>
          <td>
            <span class="teacher-student-badge">
              ${s.currentStageName.split(":")[0]} (${s.completedStages}/7)
            </span>
          </td>
          <td>
            <strong style="color: var(--gold);">${s.xp.toLocaleString()} XP</strong>
          </td>
          <td>
            <span style="color: var(--primary); font-weight: 700;">${s.streak} ngày</span>
          </td>
          <td>
            <div style="font-weight: 700;">${s.latestExamScore}</div>
            <div style="font-size: 0.72rem; color: var(--ink-muted);">${s.latestExamTitle || ""}</div>
          </td>
          <td style="font-size: 0.78rem; color: var(--ink-secondary);">
            ${s.lastActiveDate}
          </td>
          <td style="text-align: center;">
            <button type="button" class="btn btn-secondary btn-sm btn-teacher-view-detail" data-uid="${s.id}" style="padding: 4px 8px; font-size: 0.78rem;">
              Chi Tiết
            </button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll(".btn-teacher-view-detail").forEach(btn => {
      btn.addEventListener("click", () => {
        const uid = btn.getAttribute("data-uid");
        this.openStudentDetailModal(uid);
      });
    });
  }

  openStudentDetailModal(uid) {
    const user = this.userManager.users.find(u => u.id === uid);
    if (!user) return;
    const modal = document.getElementById("teacherStudentDetailModal");
    if (!modal) return;

    document.getElementById("detailStudentAvatar").textContent = this.normalizeAvatar(user.avatar);
    document.getElementById("detailStudentName").textContent = user.name;
    document.getElementById("detailStudentSub").textContent = `${LEVEL_LABELS[user.currentLevel] || user.currentLevel} -> ${TARGET_LABELS[user.targetLevel] || user.targetLevel}`;
    document.getElementById("detailStudentXP").textContent = (user.xp || 0) + " XP";
    document.getElementById("detailStudentStreak").textContent = (user.streak || 1) + " Ngày";
    document.getElementById("detailStudentCreated").textContent = user.createdAt || "--";

    // 7 Stages Roadmap
    const roadmapListEl = document.getElementById("detailStudentRoadmapList");
    if (roadmapListEl) {
      const roadmap = user.roadmap || {};
      const stages = [
        { k: "stage1", n: "Chặng 1: Nhập Môn Pinyin & 214 Bộ Thủ" },
        { k: "stage2", n: "Chặng 2: Nền Tảng HSK 2 & Giao Tiếp Đời Sống" },
        { k: "stage3", n: "Chặng 3: Trung Cấp HSK 3 & Liên Từ Ghép Câu" },
        { k: "stage4", n: "Chặng 4: Nâng Cao HSK 4 & Ngữ Pháp Chuyên Sâu" },
        { k: "stage5", n: "Chặng 5: Báo Chí HSK 5 & Văn Phong Trang Trọng" },
        { k: "stage6", n: "Chặng 6: Thành Thạo HSK 6 & Biên Phiên Dịch" },
        { k: "stage7", n: "Chặng 7: Học Thuật & Luận Văn Chuyên Ngành (IMRaD)" }
      ];

      roadmapListEl.innerHTML = stages.map(st => {
        const data = roadmap[st.k];
        let statusTag = `<span style="color: var(--ink-muted);">Khóa</span>`;
        if (data && data.passedTest) {
          statusTag = `<span style="color: var(--secondary); font-weight: 700;">Hoàn Thành</span>`;
        } else if (data && data.unlocked) {
          statusTag = `<span style="color: var(--gold-dark); font-weight: 700;">Đang Học</span>`;
        }
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 8px 12px; border-radius: var(--radius-sm); font-size: 0.82rem;">
            <span>${st.n}</span>
            <span>${statusTag}</span>
          </div>
        `;
      }).join("");
    }

    // Exam History
    const examListEl = document.getElementById("detailStudentExamList");
    if (examListEl) {
      const exams = user.examHistory || [];
      if (exams.length === 0) {
        examListEl.innerHTML = `<div style="font-size: 0.82rem; color: var(--ink-muted); font-style: italic;">Học viên chưa làm bài kiểm tra nào.</div>`;
      } else {
        examListEl.innerHTML = exams.map(ex => {
          const correct = ex.correctCount !== undefined ? ex.correctCount : (ex.score ?? 0);
          const total = ex.totalQuestions !== undefined ? ex.totalQuestions : (ex.total ?? 0);
          const percent = ex.scorePercent !== undefined
            ? ex.scorePercent
            : (total > 0 ? Math.round((correct / total) * 100) : 0);
          const isPassed = ex.isPassed !== undefined ? Boolean(ex.isPassed) : Boolean(ex.passed);
          return `
            <div style="display: flex; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid var(--border); font-size: 0.82rem;">
              <div>
                <strong>${ex.examTitle || "Bài thi"}</strong>
                <div style="font-size: 0.72rem; color: var(--ink-muted);">${ex.date || "--"}</div>
              </div>
              <div style="text-align: right;">
                <span style="font-weight: 800; color: ${isPassed ? 'var(--secondary)' : 'var(--primary)'};">${percent}% (${correct}/${total})</span>
                <div style="font-size: 0.72rem;">${isPassed ? 'Đạt' : 'Chưa đạt'}</div>
              </div>
            </div>
          `;
        }).join("");
      }
    }

    // Activity Logs (newest 10 first)
    const logsEl = document.getElementById("detailStudentLogsList");
    if (logsEl) {
      const logs = (user.activityLogs || []).slice(0, 10);
      if (logs.length === 0) {
        logsEl.innerHTML = `<div>Chưa có nhật ký hoạt động.</div>`;
      } else {
        logsEl.innerHTML = logs.map(l => {
          return `
            <div style="display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed var(--border);">
              <span>${l.action}</span>
              <span style="color: var(--ink-muted); font-size: 0.75rem;">${l.timestamp}</span>
            </div>
          `;
        }).join("");
      }
    }

    modal.style.display = "flex";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.app = new AppController();
});

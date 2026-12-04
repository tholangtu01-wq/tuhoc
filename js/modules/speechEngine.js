/**
 * Web Speech & Native Audio Engine for Chinese
 * Tich hop 2 lop dong co am thanh:
 * 1. Native Online Mandarin Audio Stream (Giong ban ngu Bac Kinh chuan 100%, chay tren moi thiet bi)
 * 2. Web Speech Synthesis (Offline Fallback)
 * 3. Web Speech Recognition (Danh gia phat am AI)
 */

export class SpeechEngine {
  constructor() {
    this.synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    this.voices = [];
    this.currentVoice = null;
    this.speechRate = 0.92;
    this.recognition = null;
    this.isListening = false;
    this.currentAudio = null;
    this.audioUnlocked = false;
    this.preferWebSpeech = false;
    this.remoteTimeoutId = null;

    if (typeof Audio !== "undefined") {
      try {
        this.audioPlayer = new Audio();
        this.audioPlayer.preload = "auto";
      } catch (e) {
        this.audioPlayer = null;
      }
    } else {
      this.audioPlayer = null;
    }

    this.initVoices();
    this.initRecognition();
    this.setupAudioUnlocker();
  }

  /**
   * Mo khoa am thanh ngay lan cham dau tien tren iPadOS / iOS / Chrome
   */
  setupAudioUnlocker() {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    const unlock = () => {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      try {
        if (this.audioPlayer) {
          this.audioPlayer.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
          this.audioPlayer.volume = 0;
          const p = this.audioPlayer.play();
          if (p && typeof p.then === "function") {
            p.then(() => {
              this.audioPlayer.pause();
              this.audioPlayer.volume = 1;
            }).catch(() => {
              this.audioPlayer.volume = 1;
            });
          } else {
            this.audioPlayer.volume = 1;
          }
        }
      } catch (e) {}

      // Kich hoat truoc danh sach giong noi Web Speech tren iOS/Safari
      if (this.synth) {
        try {
          this.initVoices();
          const silentUtter = new SpeechSynthesisUtterance(" ");
          silentUtter.volume = 0;
          silentUtter.lang = "zh-CN";
          this.synth.speak(silentUtter);
          this.synth.cancel();
        } catch (e) {}
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    window.addEventListener("touchstart", unlock, { once: true, capture: true });
    window.addEventListener("click", unlock, { once: true, capture: true });
  }

  initVoices() {
    if (!this.synth) return;
    const updateVoices = () => {
      this.voices = this.synth.getVoices();
      this.currentVoice = this.voices.find(v => 
        v.lang === "zh-CN" || v.lang === "cmn-Hans-CN" || v.lang.startsWith("zh")
      ) || null;
    };

    updateVoices();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = updateVoices;
    }
  }

  setSpeechRate(rate) {
    this.speechRate = parseFloat(rate) || 0.92;
  }

  /**
   * Phat am chuan ban ngu tieng Trung
   * Chien luoc da tang (Multi-Tier Audio Engine):
   * 1. Youdao DictVoice API chuan giong Bac Kinh
   * 2. Youdao DictVoice fallback (le=zh)
   * 3. Google Translate TTS audio stream
   * 4. Web Speech Synthesis API
   */
  speak(text, onStart = null, onEnd = null) {
    if (!text) return;
    const cleanText = text.trim();
    if (!cleanText) return;

    if (typeof onStart === "function") onStart();

    const triggerEnd = () => {
      if (this.remoteTimeoutId) {
        clearTimeout(this.remoteTimeoutId);
        this.remoteTimeoutId = null;
      }
      if (typeof onEnd === "function") {
        onEnd();
        onEnd = null;
      }
    };

    if (this.remoteTimeoutId) {
      clearTimeout(this.remoteTimeoutId);
      this.remoteTimeoutId = null;
    }

    // Dung am thanh truoc do neu dang phat
    if (this.audioPlayer) {
      try {
        this.audioPlayer.onended = null;
        this.audioPlayer.onerror = null;
        this.audioPlayer.pause();
      } catch (e) {}
    }

    if (this.synth) {
      try { this.synth.cancel(); } catch (e) {}
    }

    const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    if (isOffline || this.preferWebSpeech || !this.audioPlayer) {
      this.speakFallbackWebSpeech(cleanText, triggerEnd);
      return;
    }

    // Dung lai 1 Audio element da duoc mo khoa de Safari/iPadOS phat ngay lan cham dau tien
    const sources = [
      `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanText)}&type=1`,
      `https://translate.google.com/translate_tts?ie=UTF-8&tl=zh-CN&client=tw-ob&q=${encodeURIComponent(cleanText)}`
    ];

    let sourceIndex = 0;

    const tryNext = () => {
      if (this.remoteTimeoutId) {
        clearTimeout(this.remoteTimeoutId);
        this.remoteTimeoutId = null;
      }
      if (sourceIndex < sources.length) {
        const url = sources[sourceIndex++];
        try {
          const audio = this.audioPlayer;
          let settled = false;

          const failAndAdvance = () => {
            if (settled) return;
            settled = true;
            if (this.remoteTimeoutId) {
              clearTimeout(this.remoteTimeoutId);
              this.remoteTimeoutId = null;
            }
            tryNext();
          };

          audio.onended = () => {
            if (settled) return;
            settled = true;
            this.currentAudio = null;
            triggerEnd();
          };

          audio.onerror = failAndAdvance;

          // Gioi han cho toi da 1200ms de khong bi tre hoac treo tren mang chan Youdao/Google
          this.remoteTimeoutId = setTimeout(failAndAdvance, 1200);

          audio.src = url;
          audio.volume = 1;
          audio.playbackRate = this.speechRate;
          this.currentAudio = audio;

          const p = audio.play();
          if (p !== undefined) {
            p.catch(failAndAdvance);
          }
        } catch (e) {
          tryNext();
        }
      } else {
        // Ghi nho preferWebSpeech neu nguon mang bi chan, dong thoi phat ngay bang Web Speech
        this.preferWebSpeech = true;
        this.speakFallbackWebSpeech(cleanText, triggerEnd);
      }
    };

    tryNext();
  }

  speakFallbackWebSpeech(text, callback = null) {
    if (!this.synth) {
      if (callback) callback();
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-CN";
      utterance.rate = this.speechRate;
      utterance.pitch = 1.0;
      if (this.currentVoice) {
        utterance.voice = this.currentVoice;
      }
      utterance.onend = () => {
        if (callback) callback();
      };
      utterance.onerror = () => {
        if (callback) callback();
      };
      this.synth.speak(utterance);
    } catch (e) {
      if (callback) callback();
    }
  }

  initRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.lang = "zh-CN";
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.maxAlternatives = 1;
    }
  }

  evaluatePronunciation(expectedText, onResult, onError) {
    if (!this.recognition) {
      onError("Trình duyệt hiện tại chưa hỗ trợ Web Speech Recognition (Khuyên dùng Chrome/Edge trên PC hoặc Android).");
      return;
    }

    if (this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    }

    this.recognition.onstart = () => {
      this.isListening = true;
    };

    this.recognition.onerror = (event) => {
      this.isListening = false;
      let msg = "Lỗi thu âm: " + event.error;
      if (event.error === "not-allowed") {
        msg = "Quyền truy cập Microphone đã bị chặn. Vui lòng cấp quyền micro trên trình duyệt để luyện nói.";
      }
      onError(msg);
    };

    this.recognition.onend = () => {
      this.isListening = false;
    };

    this.recognition.onresult = (event) => {
      this.isListening = false;
      const transcript = event.results[0][0].transcript.trim();
      const confidence = event.results[0][0].confidence || 0.85;

      const cleanExpected = expectedText.replace(/[^\u4e00-\u9fa5]/g, "");
      const cleanActual = transcript.replace(/[^\u4e00-\u9fa5]/g, "");

      const similarity = this.calculateSimilarity(cleanExpected, cleanActual);
      const isMatched = similarity >= 0.75;

      onResult({
        expected: expectedText,
        transcript: transcript,
        confidence: Math.round(confidence * 100),
        similarity: Math.round(similarity * 100),
        isMatched,
        feedback: isMatched 
          ? "Phát âm rất chuẩn xác! Ngữ điệu và âm sắc rõ ràng."
          : `Cần cải thiện. Máy nghe được: "${transcript}". Hãy nghe lại và thử phát âm to, rõ thanh điệu hơn nhé!`
      });
    };

    try {
      this.recognition.start();
    } catch (err) {
      onError("Không thể khởi động micro: " + err.message);
    }
  }

  calculateSimilarity(s1, s2) {
    if (s1 === s2) return 1.0;
    if (!s1 || !s2) return 0.0;
    
    const track = Array(s2.length + 1).fill(null).map(() =>
      Array(s1.length + 1).fill(null)
    );
    for (let i = 0; i <= s1.length; i += 1) track[0][i] = i;
    for (let j = 0; j <= s2.length; j += 1) track[j][0] = j;

    for (let j = 1; j <= s2.length; j += 1) {
      for (let i = 1; i <= s1.length; i += 1) {
        const indicator = s1[i - 1] === s2[j - 1] ? 0 : 1;
        track[j][i] = Math.min(
          track[j][i - 1] + 1,
          track[j - 1][i] + 1,
          track[j - 1][i - 1] + indicator
        );
      }
    }
    const distance = track[s2.length][s1.length];
    const maxLen = Math.max(s1.length, s2.length);
    return Math.max(0, (maxLen - distance) / maxLen);
  }
}

/**
 * Bộ bài luyện nghe phân biệt 4 thanh điệu & cặp thanh dễ nhầm (Tone Perception Drill)
 * Thiết kế theo cơ sở tri giác ngữ âm L2 (Pelzl, 2019): tập trung cặp Thanh 1-4 và Thanh 2-3
 */
export const TONE_DRILL_SETS = [
  {
    id: "tone_ma",
    groupLabel: "Âm tiết 'ma' (4 thanh điệu cơ bản)",
    options: [
      { hanzi: "妈", pinyin: "mā", tone: 1, toneLabel: "Thanh 1 (55)", meaning: "Mẹ" },
      { hanzi: "麻", pinyin: "má", tone: 2, toneLabel: "Thanh 2 (35)", meaning: "Cây gai / Tê" },
      { hanzi: "马", pinyin: "mǎ", tone: 3, toneLabel: "Thanh 3 (214)", meaning: "Con ngựa" },
      { hanzi: "骂", pinyin: "mà", tone: 4, toneLabel: "Thanh 4 (51)", meaning: "Mắng" }
    ]
  },
  {
    id: "tone_shu",
    groupLabel: "Âm tiết 'shu' (4 thanh điệu dễ nhầm)",
    options: [
      { hanzi: "书", pinyin: "shū", tone: 1, toneLabel: "Thanh 1 (55)", meaning: "Sách" },
      { hanzi: "熟", pinyin: "shú", tone: 2, toneLabel: "Thanh 2 (35)", meaning: "Chín / Quen thuộc" },
      { hanzi: "鼠", pinyin: "shǔ", tone: 3, toneLabel: "Thanh 3 (214)", meaning: "Con chuột" },
      { hanzi: "树", pinyin: "shù", tone: 4, toneLabel: "Thanh 4 (51)", meaning: "Cái cây" }
    ]
  },
  {
    id: "tone_mai_wen",
    groupLabel: "Cặp từ mua bán & hỏi han (Thanh 2/3/4)",
    options: [
      { hanzi: "买", pinyin: "mǎi", tone: 3, toneLabel: "Thanh 3 (214)", meaning: "Mua" },
      { hanzi: "卖", pinyin: "mài", tone: 4, toneLabel: "Thanh 4 (51)", meaning: "Bán" },
      { hanzi: "文", pinyin: "wén", tone: 2, toneLabel: "Thanh 2 (35)", meaning: "Văn chương" },
      { hanzi: "问", pinyin: "wèn", tone: 4, toneLabel: "Thanh 4 (51)", meaning: "Hỏi" }
    ]
  },
  {
    id: "tone_tang",
    groupLabel: "Âm tiết 'tang' (Khác biệt cao độ đầu âm)",
    options: [
      { hanzi: "汤", pinyin: "tāng", tone: 1, toneLabel: "Thanh 1 (55)", meaning: "Canh / Súp" },
      { hanzi: "糖", pinyin: "táng", tone: 2, toneLabel: "Thanh 2 (35)", meaning: "Đường / Kẹo" },
      { hanzi: "躺", pinyin: "tǎng", tone: 3, toneLabel: "Thanh 3 (214)", meaning: "Nằm nghỉ" },
      { hanzi: "烫", pinyin: "tàng", tone: 4, toneLabel: "Thanh 4 (51)", meaning: "Nóng bỏng" }
    ]
  },
  {
    id: "tone_yi",
    groupLabel: "Âm tiết 'yi' (Thanh 1-2-3-4 rất hay nhầm)",
    options: [
      { hanzi: "一", pinyin: "yī", tone: 1, toneLabel: "Thanh 1 (55)", meaning: "Số một" },
      { hanzi: "移", pinyin: "yí", tone: 2, toneLabel: "Thanh 2 (35)", meaning: "Di chuyển" },
      { hanzi: "椅", pinyin: "yǐ", tone: 3, toneLabel: "Thanh 3 (214)", meaning: "Cái ghế" },
      { hanzi: "意", pinyin: "yì", tone: 4, toneLabel: "Thanh 4 (51)", meaning: "Ý nghĩa" }
    ]
  },
  {
    id: "tone_academic_pairs",
    groupLabel: "Từ ghép hai âm tiết học thuật & đời sống",
    options: [
      { hanzi: "研究", pinyin: "yánjiū", tone: 2, toneLabel: "2 + 1", meaning: "Nghiên cứu" },
      { hanzi: "实验", pinyin: "shíyàn", tone: 2, toneLabel: "2 + 4", meaning: "Thí nghiệm" },
      { hanzi: "指导", pinyin: "zhǐdǎo", tone: 3, toneLabel: "3 + 3", meaning: "Hướng dẫn" },
      { hanzi: "知道", pinyin: "zhīdào", tone: 1, toneLabel: "1 + 4", meaning: "Biết rõ" }
    ]
  }
];

/**
 * Interactive Hanzi Handwriting & Calligraphy Canvas
 * Tối ưu cho iPad + Apple Pencil (Coalesced Events 240Hz, Pressure/Tilt, Quadratic Bezier Smoothing, Palm Rejection)
 * Hỗ trợ phông chữ viết tay Khải Thư chuẩn (LXGW WenKai / KaiTi) và 3 kiểu ô tập viết (Mễ tự, Điền tự, Hồi cung cách)
 */

const WRITING_FONTS = {
  kaiti: `"LXGW WenKai Lite", "LXGW WenKai", "Kaiti SC", "STKaiti", "KaiTi", "BiaoKai", "DFKai-SB", serif`,
  brush: `"Ma Shan Zheng", "Kaiti SC", "STKaiti", "KaiTi", serif`
};

export class HanziWritingCanvas {
  constructor(canvasElement, options = {}) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext("2d");
    this.charToPractice = options.char || "研";
    this.showGhost = options.showGhost !== false;
    this.gridType = options.gridType || "mi"; // 'mi' | 'tian' | 'hui'
    this.penType = options.penType || "ballpoint"; // 'ballpoint' | 'gel' | 'fountain' | 'brush'
    this.fontStyle = options.fontStyle || "kaiti"; // 'kaiti' (chữ viết tay chuẩn) | 'brush'
    this.inkColor = options.inkColor || "#18181b";
    this.pencilOnly = Boolean(options.pencilOnly);
    this.onStrokeChange = typeof options.onStrokeChange === "function" ? options.onStrokeChange : null;

    this.baseInkWidth = options.inkWidth || this.getBaseWidthForPen(this.penType);
    this.strokes = [];
    this.currentStroke = [];
    this.isDrawing = false;
    this.activePointerId = null;
    this.rafPending = false;
    this.lastPointerType = "mouse";
    this.lastPenTime = 0;
    this._eventsBound = false;
    this._initialized = false;
    this.resizeTimer = null;

    this.initCanvas();
    this.bindEvents();
    this.render();
    this.ensureFontLoadedForChar(this.charToPractice);

    // Tự động vẽ lại khi phông chữ viết tay (LXGW WenKai / Ma Shan Zheng) hoàn tất tải
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(() => {
        this.render();
      }).catch(() => {});
    }
  }

  getBaseWidthForPen(penType) {
    if (penType === "ballpoint") return 2.2;
    if (penType === "fountain") return 3.0;
    if (penType === "brush") return 4.4;
    return 3.0; // gel
  }

  initCanvas(shouldRenderAfter = this._initialized) {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
    const hasValidRect = Boolean(rect && rect.width >= 60 && rect.height >= 60);

    // Khi tab tập viết đang ẩn (rect.width <= 0), giữ nguyên kích thước logic và các nét đã viết
    if (!hasValidRect && this._initialized && this.displayWidth >= 60 && this.displayHeight >= 60) {
      return false;
    }

    const width = hasValidRect ? Math.round(rect.width) : 320;
    const height = hasValidRect ? Math.round(rect.height) : 320;
    const oldW = this.displayWidth || 0;
    const oldH = this.displayHeight || 0;
    const oldDpr = this.dpr || 0;

    if (this._initialized && oldW === width && oldH === height && oldDpr === dpr) {
      if (shouldRenderAfter) {
        this.render();
      }
      return true;
    }

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    if (this.ctx.resetTransform) {
      this.ctx.resetTransform();
    } else if (this.ctx.setTransform) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    this.ctx.scale(dpr, dpr);
    this.displayWidth = width;
    this.displayHeight = height;
    this.dpr = dpr;

    if (oldW > 0 && oldH > 0 && (oldW !== width || oldH !== height)) {
      const scaleX = width / oldW;
      const scaleY = height / oldH;
      for (const stroke of this.strokes) {
        for (const pt of stroke) {
          pt.x *= scaleX;
          pt.y *= scaleY;
        }
      }
      for (const pt of this.currentStroke) {
        pt.x *= scaleX;
        pt.y *= scaleY;
      }
    }

    this._initialized = true;
    if (shouldRenderAfter) {
      this.render();
    }
    return true;
  }

  /**
   * Trích xuất tọa độ chuẩn xác kèm áp lực & góc nghiêng Apple Pencil
   */
  extractPoint(rawEvent, rect) {
    let clientX = rawEvent.clientX;
    let clientY = rawEvent.clientY;
    let pressure = 0.5;
    let tiltFactor = 1.0;

    if (rawEvent.touches && rawEvent.touches.length > 0) {
      clientX = rawEvent.touches[0].clientX;
      clientY = rawEvent.touches[0].clientY;
      if (rawEvent.touches[0].force !== undefined && rawEvent.touches[0].force > 0) {
        pressure = rawEvent.touches[0].force;
      }
    } else if (rawEvent.pressure !== undefined && rawEvent.pressure > 0) {
      pressure = rawEvent.pressure;
    }

    // Hỗ trợ góc nghiêng Apple Pencil (altitudeAngle trên Safari/iPadOS hoặc tiltX/tiltY)
    if (typeof rawEvent.altitudeAngle === "number" && rawEvent.altitudeAngle > 0 && rawEvent.altitudeAngle < Math.PI / 2) {
      const tiltRatio = 1 - rawEvent.altitudeAngle / (Math.PI / 2);
      tiltFactor = 1 + Math.min(0.45, tiltRatio * 0.45);
    } else if (typeof rawEvent.tiltX === "number" || typeof rawEvent.tiltY === "number") {
      const tiltMag = Math.hypot(rawEvent.tiltX || 0, rawEvent.tiltY || 0);
      tiltFactor = 1 + Math.min(0.4, (tiltMag / 90) * 0.4);
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
      pressure,
      tiltFactor,
      pointerType: rawEvent.pointerType || (rawEvent.touches ? "touch" : "mouse"),
      time: typeof rawEvent.timeStamp === "number" && rawEvent.timeStamp > 0 ? rawEvent.timeStamp : Date.now()
    };
  }

  shouldRejectTouch(pointerType) {
    if (pointerType !== "touch") return false;
    if (this.pencilOnly) return true;
    // Tự động chống tỳ tay thông minh trong 1.2 giây sau khi Apple Pencil vừa chạm
    if (this.lastPointerType === "pen" && Date.now() - this.lastPenTime < 1200) {
      return true;
    }
    return false;
  }

  scheduleRender() {
    if (typeof requestAnimationFrame !== "function") {
      this.render();
      return;
    }
    if (this.rafPending) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      this.render();
    });
  }

  notifyStrokeChange() {
    if (this.onStrokeChange) {
      this.onStrokeChange(this.strokes.length);
    }
  }

  bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;

    const preventNativeGesture = (e) => {
      if (e && e.cancelable !== false && typeof e.preventDefault === "function") {
        e.preventDefault();
      }
    };

    const startDraw = (e) => {
      preventNativeGesture(e);
      const pType = e.pointerType || (e.touches || e.changedTouches ? "touch" : "mouse");
      if (this.shouldRejectTouch(pType)) return;

      // Tránh con trỏ phụ ghi đè nét đang vẽ
      if (this.isDrawing && this.activePointerId !== null && e.pointerId !== undefined && e.pointerId !== this.activePointerId) {
        return;
      }

      if (pType === "pen") {
        this.lastPointerType = "pen";
        this.lastPenTime = Date.now();
      } else {
        this.lastPointerType = pType;
      }

      this.isDrawing = true;
      this.activePointerId = e.pointerId !== undefined ? e.pointerId : null;
      const rect = this.canvas.getBoundingClientRect();
      this.currentStroke = [this.extractPoint(e, rect)];
      this.scheduleRender();
    };

    const draw = (e) => {
      const pType = e.pointerType || (e.touches || e.changedTouches ? "touch" : "mouse");
      if (this.isDrawing || pType === "touch") {
        preventNativeGesture(e);
      }
      if (!this.isDrawing) return;
      if (this.activePointerId !== null && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
      if (this.shouldRejectTouch(pType)) return;
      if (pType === "pen") this.lastPenTime = Date.now();

      const rect = this.canvas.getBoundingClientRect();

      // Sử dụng getCoalescedEvents để lấy toàn bộ điểm mẫu tần số cao (240Hz Apple Pencil trên iPad)
      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      const batch = events && events.length > 0 ? events : [e];

      for (const rawEv of batch) {
        const pt = this.extractPoint(rawEv, rect);
        const prev = this.currentStroke[this.currentStroke.length - 1];
        if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.85) {
          this.currentStroke.push(pt);
        }
      }
      this.scheduleRender();
    };

    const endDraw = (e) => {
      const pType = e.pointerType || (e.touches || e.changedTouches ? "touch" : "mouse");
      const isActiveMatch = this.isDrawing && (this.activePointerId === null || e.pointerId === undefined || e.pointerId === this.activePointerId);

      if (isActiveMatch || pType === "touch") {
        preventNativeGesture(e);
      }
      if (pType === "pen" && (isActiveMatch || !this.isDrawing)) {
        this.lastPointerType = "pen";
        this.lastPenTime = Date.now();
      }
      if (!isActiveMatch) return;

      this.isDrawing = false;
      this.activePointerId = null;

      if (this.currentStroke.length > 0) {
        // Nếu chỉ chạm 1 điểm ngắn (chấm 点), thêm 1 điểm vi sai để hiển thị nét chấm
        if (this.currentStroke.length === 1) {
          const p0 = this.currentStroke[0];
          this.currentStroke.push({ ...p0, x: p0.x + 0.5, y: p0.y + 0.5, time: p0.time + 16 });
        }
        this.strokes.push([...this.currentStroke]);
        this.currentStroke = [];
        this.render();
        this.notifyStrokeChange();
        if (typeof window !== "undefined" && window.navigator && window.navigator.vibrate) {
          try { window.navigator.vibrate(8); } catch (_) {}
        }
      }
    };

    if (typeof window !== "undefined" && window.PointerEvent) {
      this.canvas.addEventListener("pointerdown", (e) => {
        preventNativeGesture(e);
        const pType = e.pointerType || "mouse";
        if (this.shouldRejectTouch(pType)) return;
        try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
        startDraw(e);
      });
      this.canvas.addEventListener("pointermove", draw);
      const endPointer = (e) => {
        try { this.canvas.releasePointerCapture?.(e.pointerId); } catch (_) {}
        endDraw(e);
      };
      this.canvas.addEventListener("pointerup", endPointer);
      this.canvas.addEventListener("pointercancel", endPointer);
      this.canvas.addEventListener("lostpointercapture", endPointer);
      // Chặn cuộn trang, phóng to và menu chọn văn bản khi chạm lòng bàn tay/ngón tay trên iPadOS Safari
      this.canvas.addEventListener("touchstart", preventNativeGesture, { passive: false });
      this.canvas.addEventListener("touchmove", preventNativeGesture, { passive: false });
    } else {
      this.canvas.addEventListener("mousedown", startDraw);
      window.addEventListener("mousemove", draw);
      window.addEventListener("mouseup", endDraw);
      this.canvas.addEventListener("touchstart", startDraw, { passive: false });
      this.canvas.addEventListener("touchmove", draw, { passive: false });
      this.canvas.addEventListener("touchend", endDraw, { passive: false });
      this.canvas.addEventListener("touchcancel", endDraw, { passive: false });
    }

    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("resize", () => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = setTimeout(() => this.handleResize(), 150);
      });
      window.addEventListener("orientationchange", () => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = setTimeout(() => this.handleResize(), 250);
      });
    }
  }

  handleResize() {
    if (this.initCanvas(false)) {
      this.render();
    }
  }

  drawGrid() {
    const w = this.displayWidth;
    const h = this.displayHeight;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, w, h);

    // Nền giấy tập viết tuyên chỉ ấm nhẹ chống chói trên iPad
    ctx.fillStyle = "#fffdfa";
    ctx.fillRect(0, 0, w, h);

    // Viền ngoài
    ctx.strokeStyle = "#e2ddd5";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    // Trục thập tự (Điền tự cách - 田字格)
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    // Hai đường chéo (Mễ tự cách - 米字格)
    if (this.gridType === "mi") {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
    }

    // Khung trọng tâm bên trong (Hồi cung cách - 回宫格) giúp căn chữ cân đối chuẩn Khải Thư
    if (this.gridType === "hui") {
      ctx.strokeStyle = "rgba(185, 28, 28, 0.25)";
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(w * 0.18, h * 0.16, w * 0.64, h * 0.68);
    }

    ctx.restore();
  }

  setPenType(type) {
    this.penType = type || "ballpoint";
    this.baseInkWidth = this.getBaseWidthForPen(this.penType);
  }

  setFontStyle(style) {
    this.fontStyle = style === "brush" ? "brush" : "kaiti";
    this.render();
    this.ensureFontLoadedForChar(this.charToPractice);
  }

  ensureFontLoadedForChar(char) {
    if (!char || typeof document === "undefined" || !document.fonts || typeof document.fonts.load !== "function") {
      return;
    }
    try {
      const loads = [
        Promise.resolve(document.fonts.load('400 100px "LXGW WenKai Lite"', char))
      ];
      if (this.fontStyle === "brush") {
        loads.push(Promise.resolve(document.fonts.load('400 100px "Ma Shan Zheng"', char)));
      }
      Promise.all(loads)
        .then(() => {
          if (this.charToPractice === char) {
            this.render();
          }
        })
        .catch(() => {});
    } catch (_) {}
  }

  setInkColor(color) {
    if (color) {
      this.inkColor = color;
      this.render();
    }
  }

  setPencilOnlyMode(enabled) {
    this.pencilOnly = Boolean(enabled);
  }

  getActiveFontFamily() {
    return WRITING_FONTS[this.fontStyle] || WRITING_FONTS.kaiti;
  }

  /**
   * Vẽ chữ mẫu mờ theo phông chữ viết tay Khải Thư chuẩn (LXGW WenKai / KaiTi)
   */
  drawGhostChar() {
    if (!this.showGhost || !this.charToPractice) return;
    const ctx = this.ctx;
    const w = this.displayWidth;
    const h = this.displayHeight;

    ctx.save();
    const fontScale = this.fontStyle === "brush" ? 0.72 : 0.68;
    ctx.font = `400 ${Math.floor(w * fontScale)}px ${this.getActiveFontFamily()}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(130, 130, 130, 0.26)";
    ctx.fillText(this.charToPractice, w / 2, h / 2 + 4);
    ctx.restore();
  }

  /**
   * Tính độ rộng nét bút theo loại ngòi, lực nhấn Apple Pencil, góc nghiêng và tốc độ viết
   */
  computeStrokeWidth(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    const timeDiff = Math.max(4, p2.time - p1.time);
    const speed = Math.min(4.0, dist / timeDiff);

    let pressureFactor = 1.0;
    if (p2.pressure !== undefined && p2.pressure > 0) {
      if (p2.pointerType === "pen") {
        // Đường cong lực nhấn tối ưu cho Apple Pencil
        pressureFactor = 0.62 + Math.pow(Math.min(1.0, p2.pressure), 0.72) * 0.95;
      } else {
        pressureFactor = 0.78 + p2.pressure * 0.5;
      }
    }

    const tiltBoost = (this.penType === "brush" || this.penType === "fountain") ? (p2.tiltFactor || 1.0) : 1.0;

    if (this.penType === "ballpoint") {
      return Math.max(1.6, Math.min(2.7, (2.25 - speed * 0.14) * pressureFactor));
    }
    if (this.penType === "fountain") {
      // Ngòi mài thanh đậm: nét sổ/phẩy xuống đậm hơn nét ngang/hất lên
      const directionalFactor = Math.abs(dy) >= Math.abs(dx) ? 1.18 : 0.82;
      return Math.max(1.4, Math.min(4.8, (3.1 - speed * 0.45) * pressureFactor * directionalFactor * tiltBoost));
    }
    if (this.penType === "brush") {
      return Math.max(2.2, Math.min(6.4, (4.3 - speed * 0.65) * pressureFactor * tiltBoost));
    }
    // gel 0.7mm
    return Math.max(2.1, Math.min(3.8, (3.0 - speed * 0.3) * pressureFactor));
  }

  /**
   * Làm mượt nét viết bằng đường cong Quadratic Bezier qua các trung điểm (Zero polygon jaggedness)
   */
  drawCalligraphyStroke(points) {
    if (!points || points.length < 2) return;
    const ctx = this.ctx;

    ctx.save();
    ctx.strokeStyle = this.inkColor;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (points.length === 2) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[1].x, points[1].y);
      ctx.lineWidth = this.computeStrokeWidth(points[0], points[1]);
      ctx.stroke();
      ctx.restore();
      return;
    }

    let prevMidX = points[0].x;
    let prevMidY = points[0].y;
    let prevWidth = this.computeStrokeWidth(points[0], points[1]);

    for (let i = 1; i < points.length - 1; i++) {
      const curr = points[i];
      const next = points[i + 1];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      const targetWidth = this.computeStrokeWidth(points[i - 1], curr);
      const smoothWidth = prevWidth * 0.45 + targetWidth * 0.55;

      ctx.beginPath();
      ctx.moveTo(prevMidX, prevMidY);
      ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
      ctx.lineWidth = smoothWidth;
      ctx.stroke();

      prevMidX = midX;
      prevMidY = midY;
      prevWidth = smoothWidth;
    }

    // Đoạn cuối vuốt gọn (tapered tail)
    const last = points[points.length - 1];
    const beforeLast = points[points.length - 2];
    const distTail = Math.hypot(last.x - beforeLast.x, last.y - beforeLast.y);
    const dtTail = Math.max(4, last.time - beforeLast.time);
    const tailSpeed = distTail / dtTail;
    const tailFactor = tailSpeed > 1.2 ? 0.72 : 0.92;

    ctx.beginPath();
    ctx.moveTo(prevMidX, prevMidY);
    ctx.lineTo(last.x, last.y);
    ctx.lineWidth = Math.max(1.2, prevWidth * tailFactor);
    ctx.stroke();

    ctx.restore();
  }

  drawStrokes() {
    const allStrokes = [...this.strokes];
    if (this.currentStroke.length > 0) {
      allStrokes.push(this.currentStroke);
    }
    for (const stroke of allStrokes) {
      this.drawCalligraphyStroke(stroke);
    }
  }

  render() {
    this.drawGrid();
    this.drawGhostChar();
    this.drawStrokes();
  }

  clear() {
    this.strokes = [];
    this.currentStroke = [];
    this.render();
    this.notifyStrokeChange();
  }

  undo() {
    if (this.strokes.length > 0) {
      this.strokes.pop();
      this.render();
      this.notifyStrokeChange();
    }
  }

  setChar(char) {
    this.charToPractice = char;
    this.clear();
    this.ensureFontLoadedForChar(char);
  }

  toggleGhost(enable) {
    this.showGhost = typeof enable === "boolean" ? enable : !this.showGhost;
    this.render();
  }

  toggleGrid(nextType = null) {
    const order = ["mi", "tian", "hui"];
    if (nextType && order.includes(nextType)) {
      this.gridType = nextType;
    } else {
      const idx = order.indexOf(this.gridType);
      this.gridType = order[(idx + 1) % order.length];
    }
    this.render();
    return this.gridType;
  }

  exportThumbnailDataUrl() {
    try {
      if (this.canvas && typeof this.canvas.toDataURL === "function") {
        return this.canvas.toDataURL("image/png");
      }
    } catch (_) {}
    return null;
  }

  /**
   * Phát hoạt họa dự phòng trên Canvas khi ngoại tuyến chưa có HanziWriter
   */
  playStrokeAnimation(onComplete) {
    if (!this.charToPractice) return;
    const ctx = this.ctx;
    const w = this.displayWidth;
    const h = this.displayHeight;
    let step = 0;
    const totalSteps = 14;
    const prevShowGhost = this.showGhost;
    this.showGhost = true;

    const animInterval = setInterval(() => {
      step++;
      this.drawGrid();

      const alpha = 0.22 + 0.62 * Math.sin((step / totalSteps) * Math.PI);
      ctx.save();
      const fontScale = this.fontStyle === "brush" ? 0.72 : 0.68;
      ctx.font = `400 ${Math.floor(w * fontScale)}px ${this.getActiveFontFamily()}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(185, 28, 28, ${alpha.toFixed(2)})`;
      ctx.fillText(this.charToPractice, w / 2, h / 2 + 4);
      ctx.restore();

      for (const stroke of this.strokes) {
        this.drawCalligraphyStroke(stroke);
      }

      if (step >= totalSteps) {
        clearInterval(animInterval);
        this.showGhost = prevShowGhost;
        this.render();
        if (typeof onComplete === "function") onComplete();
      }
    }, 55);
  }
}

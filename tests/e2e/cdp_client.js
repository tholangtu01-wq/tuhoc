/**
 * Zero-dependency Chrome DevTools Protocol (CDP) driver for Node v22+.
 * Drives headless Microsoft Edge or Google Chrome via native WebSocket + fetch.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execSync } from "node:child_process";

const BROWSER_CANDIDATES = [
  process.env.E2E_BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/microsoft-edge"
].filter(Boolean);

export function findBrowserExecutable() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `No headless Chromium/Edge executable found. Checked: ${BROWSER_CANDIDATES.join(", ")}`
  );
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

const KEY_CODE_MAP = {
  Space: 32,
  " ": 32,
  Enter: 13,
  Escape: 27,
  Backspace: 8,
  Tab: 9,
  Delete: 46,
  "/": 191,
  "?": 191,
  "1": 49,
  "2": 50,
  "3": 51,
  "4": 52,
  "5": 53,
  "6": 54,
  "7": 55,
  a: 65,
  b: 66,
  c: 67,
  f: 70,
  g: 71,
  m: 77,
  p: 80,
  z: 90
};

export class CdpPage {
  constructor(browser, sessionId, targetId, browserContextId) {
    this.browser = browser;
    this.sessionId = sessionId;
    this.targetId = targetId;
    this.browserContextId = browserContextId;
    this.pageErrors = [];
    this.consoleErrors = [];
    this.dialogsSeen = [];
    this._dialogQueue = [];
    this._unsubs = [];
    this._closed = false;
  }

  async init(options = {}) {
    this._unsubs.push(
      this.browser.onSessionEvent(this.sessionId, "Runtime.exceptionThrown", (params) => {
        const d = params?.exceptionDetails;
        const msg =
          d?.exception?.description ||
          d?.exception?.value ||
          d?.text ||
          "Uncaught Runtime exception";
        this.pageErrors.push(String(msg));
      })
    );

    this._unsubs.push(
      this.browser.onSessionEvent(this.sessionId, "Runtime.consoleAPICalled", (params) => {
        if (params?.type === "error") {
          const text = (params.args || []).map((a) => a.value ?? a.description ?? "").join(" ");
          this.consoleErrors.push(text);
        }
      })
    );

    this._unsubs.push(
      this.browser.onSessionEvent(this.sessionId, "Page.javascriptDialogOpening", async (params) => {
        this.dialogsSeen.push({
          type: params.type,
          message: params.message,
          defaultPrompt: params.defaultPrompt || ""
        });
        const next = this._dialogQueue.length > 0 ? this._dialogQueue.shift() : { accept: true };
        const accept = next.accept !== undefined ? Boolean(next.accept) : true;
        const payload = { accept };
        if (params.type === "prompt" && accept) {
          payload.promptText = next.promptText !== undefined ? String(next.promptText) : "";
        }
        try {
          await this.send("Page.handleJavaScriptDialog", payload);
        } catch {
          // Ignore if target closed mid-dialog
        }
      })
    );

    await this.send("Page.enable");
    await this.send("Runtime.enable");
    await this.send("DOM.enable");
    await this.send("Network.enable");

    if (!options.keepServiceWorker) {
      await this.send("Network.setBypassServiceWorker", { bypass: true });
    }

    if (options.blockedUrls && options.blockedUrls.length > 0) {
      await this.send("Network.setBlockedURLs", { urls: options.blockedUrls });
    }

    if (options.initScript) {
      await this.send("Page.addScriptToEvaluateOnNewDocument", { source: options.initScript });
    }

    if (options.viewport) {
      await this.setViewport(options.viewport);
    }
  }

  send(method, params = {}) {
    return this.browser.send(method, params, this.sessionId);
  }

  queueDialogResponse(response) {
    this._dialogQueue.push(response);
  }

  queueDialogResponses(responses) {
    for (const r of responses) this._dialogQueue.push(r);
  }

  clearErrors() {
    this.pageErrors = [];
    this.consoleErrors = [];
  }

  async setBlockedURLs(urls = []) {
    await this.send("Network.setBlockedURLs", { urls });
  }

  async setViewport({ width, height, deviceScaleFactor = 2, mobile = true, hasTouch = true }) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor,
      mobile
    });
    await this.send("Emulation.setTouchEmulationEnabled", {
      enabled: Boolean(hasTouch),
      maxTouchPoints: hasTouch ? 5 : 1
    });
  }

  async goto(url, { timeout = 25000, waitForApp = true } = {}) {
    const loadPromise = this.browser.waitForSessionEvent(
      this.sessionId,
      "Page.loadEventFired",
      timeout
    );
    await this.send("Page.navigate", { url });
    await loadPromise;
    await this.waitForDocumentReady(timeout, waitForApp);
  }

  async reload({ ignoreCache = false, timeout = 25000, waitForApp = true } = {}) {
    const loadPromise = this.browser.waitForSessionEvent(
      this.sessionId,
      "Page.loadEventFired",
      timeout
    );
    await this.send("Page.reload", { ignoreCache });
    await loadPromise;
    await this.waitForDocumentReady(timeout, waitForApp);
  }

  async waitForDocumentReady(timeout = 10000, waitForApp = true) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const ready = await this.eval(
        (needApp) =>
          document.readyState === "complete" &&
          (!needApp || Boolean(window.app && window.app.userManager)),
        waitForApp
      );
      if (ready) {
        await delay(30);
        return;
      }
      await delay(30);
    }
    throw new Error(`Timed out waiting for document ready (waitForApp=${waitForApp})`);
  }

  async eval(fnOrExpr, ...args) {
    let expression;
    if (typeof fnOrExpr === "function") {
      const serializedArgs = args.map((a) => JSON.stringify(a)).join(", ");
      expression = `(${fnOrExpr.toString()})(${serializedArgs})`;
    } else {
      expression = String(fnOrExpr);
    }

    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true
    });

    if (res?.exceptionDetails) {
      const d = res.exceptionDetails;
      const msg =
        d.exception?.description ||
        d.exception?.value ||
        d.text ||
        "Evaluation error";
      throw new Error(`Browser eval failed: ${msg}`);
    }

    return res?.result?.value;
  }

  async waitForFunction(fn, args = [], { timeout = 5000, interval = 40 } = {}) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const ok = await this.eval(fn, ...args);
      if (ok) return ok;
      await delay(interval);
    }
    throw new Error(`waitForFunction timed out after ${timeout}ms`);
  }

  async waitForSelector(selector, { visible = true, timeout = 5000 } = {}) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const found = await this.eval(
        (sel, vis) => {
          const el = document.querySelector(sel);
          if (!el) return false;
          if (!vis) return true;
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
            return false;
          }
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        },
        selector,
        visible
      );
      if (found) return true;
      await delay(35);
    }
    throw new Error(`Selector "${selector}" (visible=${visible}) not found within ${timeout}ms`);
  }

  async getElementBox(selector) {
    const box = await this.eval((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return {
        x: r.left,
        y: r.top,
        width: r.width,
        height: r.height,
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2
      };
    }, selector);
    if (!box || box.width <= 0 || box.height <= 0) {
      throw new Error(`Element "${selector}" is not visible or has zero size`);
    }
    return box;
  }

  async click(selector, { timeout = 5000 } = {}) {
    await this.waitForSelector(selector, { visible: true, timeout });
    const box = await this.getElementBox(selector);
    const x = Math.round(box.cx);
    const y = Math.round(box.cy);

    await this.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x,
      y,
      button: "none",
      buttons: 0
    });
    await this.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      buttons: 1,
      clickCount: 1
    });
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x,
      y,
      button: "left",
      buttons: 0,
      clickCount: 1
    });
    await delay(25);
  }

  async tap(selector, { timeout = 5000 } = {}) {
    await this.waitForSelector(selector, { visible: true, timeout });
    const box = await this.getElementBox(selector);
    const x = Math.round(box.cx);
    const y = Math.round(box.cy);

    await this.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1, force: 0.6 }]
    });
    await this.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: []
    });
    await delay(25);
  }

  async type(selector, text, { clear = true, timeout = 5000 } = {}) {
    await this.click(selector, { timeout });
    if (clear) {
      await this.eval((sel) => {
        const el = document.querySelector(sel);
        if (!el) return;
        el.focus();
        el.value = "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, selector);
    } else {
      await this.eval((sel) => document.querySelector(sel)?.focus(), selector);
    }
    if (text.length > 0) {
      await this.send("Input.insertText", { text: String(text) });
    }
    await delay(25);
  }

  async select(selector, value, { timeout = 5000 } = {}) {
    await this.waitForSelector(selector, { visible: true, timeout });
    const ok = await this.eval(
      (sel, val) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        el.focus();
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return el.value === val;
      },
      selector,
      value
    );
    if (!ok) {
      throw new Error(`Failed to select value "${value}" on "${selector}"`);
    }
    await delay(25);
  }

  async pressKey(key, { code, ctrlKey = false, altKey = false, shiftKey = false, metaKey = false } = {}) {
    let modifiers = 0;
    if (altKey) modifiers |= 1;
    if (ctrlKey) modifiers |= 2;
    if (metaKey) modifiers |= 4;
    if (shiftKey) modifiers |= 8;

    const resolvedCode =
      code ||
      (key === " " || key === "Space"
        ? "Space"
        : key.length === 1 && /[a-zA-Z]/.test(key)
        ? `Key${key.toUpperCase()}`
        : key.length === 1 && /[0-9]/.test(key)
        ? `Digit${key}`
        : key);

    const resolvedKey = key === "Space" ? " " : key;
    const vk = KEY_CODE_MAP[key] || KEY_CODE_MAP[key.toLowerCase()] || 0;

    await this.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: resolvedKey,
      code: resolvedCode,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
      modifiers
    });
    if (resolvedKey.length === 1 && !ctrlKey && !altKey && !metaKey) {
      await this.send("Input.dispatchKeyEvent", {
        type: "char",
        text: resolvedKey,
        key: resolvedKey,
        code: resolvedCode,
        windowsVirtualKeyCode: vk,
        modifiers
      });
    }
    await this.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: resolvedKey,
      code: resolvedCode,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
      modifiers
    });
    await delay(25);
  }

  async dispatchPenStroke(selector, normPoints, { force = 0.7, stepDelayMs = 8 } = {}) {
    const box = await this.getElementBox(selector);
    const pts = normPoints.map(([nx, ny]) => ({
      x: Math.round(box.x + nx * box.width),
      y: Math.round(box.y + ny * box.height)
    }));
    if (pts.length === 0) return;

    await this.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: pts[0].x,
      y: pts[0].y,
      button: "left",
      buttons: 1,
      clickCount: 1,
      pointerType: "pen",
      force
    });

    for (let i = 1; i < pts.length; i++) {
      if (stepDelayMs > 0) await delay(stepDelayMs);
      await this.send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: pts[i].x,
        y: pts[i].y,
        button: "left",
        buttons: 1,
        pointerType: "pen",
        force
      });
    }

    const last = pts[pts.length - 1];
    await this.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: last.x,
      y: last.y,
      button: "left",
      buttons: 0,
      clickCount: 1,
      pointerType: "pen",
      force: 0
    });
    await delay(25);
  }

  async dispatchTouchStroke(selector, normPoints, { force = 0.5, stepDelayMs = 8 } = {}) {
    const box = await this.getElementBox(selector);
    const pts = normPoints.map(([nx, ny]) => ({
      x: Math.round(box.x + nx * box.width),
      y: Math.round(box.y + ny * box.height)
    }));
    if (pts.length === 0) return;

    await this.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: pts[0].x, y: pts[0].y, id: 1, force }]
    });

    for (let i = 1; i < pts.length; i++) {
      if (stepDelayMs > 0) await delay(stepDelayMs);
      await this.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: pts[i].x, y: pts[i].y, id: 1, force }]
      });
    }

    await this.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: []
    });
    await delay(25);
  }

  async close() {
    if (this._closed) return;
    this._closed = true;
    this.browser._activePages?.delete(this);
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    try {
      await this.browser.send("Target.disposeBrowserContext", {
        browserContextId: this.browserContextId
      });
    } catch {
      // Ignore if browser already closing
    }
  }
}

export class CdpBrowser {
  constructor(proc, ws, userDataDir) {
    this.proc = proc;
    this.ws = ws;
    this.userDataDir = userDataDir;
    this._nextId = 1;
    this._pending = new Map();
    this._sessionListeners = new Map();
    this._activePages = new Set();
    this._closed = false;

    this.ws.addEventListener("message", (evt) => {
      let msg;
      try {
        msg = JSON.parse(evt.data);
      } catch {
        return;
      }

      if (msg.id !== undefined) {
        const entry = this._pending.get(msg.id);
        if (entry) {
          this._pending.delete(msg.id);
          clearTimeout(entry.timer);
          if (msg.error) {
            entry.reject(new Error(`CDP error (${entry.method}): ${msg.error.message}`));
          } else {
            entry.resolve(msg.result);
          }
        }
        return;
      }

      if (msg.method && msg.sessionId) {
        const key = `${msg.sessionId}:${msg.method}`;
        const list = this._sessionListeners.get(key);
        if (list) {
          for (const fn of [...list]) {
            try {
              fn(msg.params);
            } catch {
              // Keep dispatcher resilient
            }
          }
        }
      }
    });
  }

  onSessionEvent(sessionId, method, fn) {
    const key = `${sessionId}:${method}`;
    if (!this._sessionListeners.has(key)) {
      this._sessionListeners.set(key, new Set());
    }
    this._sessionListeners.get(key).add(fn);
    return () => {
      this._sessionListeners.get(key)?.delete(fn);
    };
  }

  waitForSessionEvent(sessionId, method, timeout = 10000) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const unsub = this.onSessionEvent(sessionId, method, (params) => {
        clearTimeout(timer);
        unsub();
        resolve(params);
      });
      timer = setTimeout(() => {
        unsub();
        reject(new Error(`Timed out waiting for ${method} (${timeout}ms)`));
      }, timeout);
    });
  }

  send(method, params = {}, sessionId = null, timeout = 15000) {
    if (this._closed) {
      return Promise.reject(new Error(`Browser closed before sending ${method}`));
    }
    const id = this._nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(id);
        reject(new Error(`CDP command timed out: ${method} (${timeout}ms)`));
      }, timeout);
      this._pending.set(id, { resolve, reject, timer, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  async newPage(options = {}) {
    const { browserContextId } = await this.send("Target.createBrowserContext");
    const { targetId } = await this.send("Target.createTarget", {
      url: "about:blank",
      browserContextId
    });
    const { sessionId } = await this.send("Target.attachToTarget", {
      targetId,
      flatten: true
    });

    const page = new CdpPage(this, sessionId, targetId, browserContextId);
    this._activePages.add(page);
    try {
      await page.init(options);
    } catch (err) {
      await page.close().catch(() => {});
      throw err;
    }
    return page;
  }

  async closeActivePages() {
    for (const page of [...this._activePages]) {
      try {
        await page.close();
      } catch {
        // Ignore cleanup errors
      }
    }
    this._activePages.clear();
  }

  async close() {
    if (this._closed) return;
    await this.closeActivePages();
    this._closed = true;

    for (const [, entry] of this._pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error("Browser closed"));
    }
    this._pending.clear();

    try {
      if (this.ws.readyState === WebSocket.OPEN) {
        await Promise.race([
          new Promise((res) => {
            try {
              const id = this._nextId++;
              this.ws.send(JSON.stringify({ id, method: "Browser.close", params: {} }));
            } catch {}
            setTimeout(res, 250);
          }),
          delay(300)
        ]);
      }
    } catch {}

    try {
      this.ws.close();
    } catch {}

    if (this.proc && this.proc.pid) {
      const exitWait =
        this.proc.exitCode === null
          ? new Promise((resolve) => {
              this.proc.once("exit", resolve);
            })
          : Promise.resolve();

      if (process.platform === "win32") {
        try {
          execSync(`taskkill /PID ${this.proc.pid} /T /F`, { stdio: "ignore" });
        } catch {}
      } else {
        try {
          this.proc.kill("SIGKILL");
        } catch {}
      }
      await Promise.race([exitWait, delay(1500)]);
    }

    for (let attempt = 0; attempt < 15; attempt++) {
      try {
        if (fs.existsSync(this.userDataDir)) {
          fs.rmSync(this.userDataDir, { recursive: true, force: true });
        }
        if (!fs.existsSync(this.userDataDir)) break;
      } catch {
        // Wait for Windows file handle release
      }
      await delay(150);
    }
  }
}

export async function launchBrowser({ headed = false } = {}) {
  const exePath = findBrowserExecutable();
  const userDataDir = path.join(
    os.tmpdir(),
    `tiengtrungdema_e2e_browser_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  fs.mkdirSync(userDataDir, { recursive: true });

  const args = [
    ...(headed ? [] : ["--headless=new"]),
    "--remote-debugging-port=0",
    `--user-data-dir=${userDataDir}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    "--disable-extensions",
    "--mute-audio"
  ];

  const proc = spawn(exePath, args, {
    stdio: ["ignore", "ignore", "ignore"],
    windowsHide: true
  });

  const activePortFile = path.join(userDataDir, "DevToolsActivePort");
  let port = null;
  let wsPath = null;

  const deadline = Date.now() + 12000;
  try {
    while (Date.now() < deadline) {
      if (proc.exitCode !== null) {
        throw new Error(`Browser exited prematurely with code ${proc.exitCode}`);
      }
      if (fs.existsSync(activePortFile)) {
        try {
          const content = fs.readFileSync(activePortFile, "utf8").trim();
          const lines = content.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          if (lines.length >= 2) {
            port = parseInt(lines[0], 10);
            wsPath = lines[1];
            if (Number.isFinite(port) && wsPath.startsWith("/")) break;
          }
        } catch {
          // Edge/Chrome may hold a brief EBUSY lock while writing DevToolsActivePort
        }
      }
      await delay(40);
    }

    if (!port || !wsPath) {
      throw new Error("Timed out waiting for DevToolsActivePort");
    }

    const wsUrl = `ws://127.0.0.1:${port}${wsPath}`;
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("WebSocket connect timeout")), 8000);
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener("error", (err) => {
        clearTimeout(timer);
        reject(new Error(`WebSocket connect error: ${err?.message || "unknown"}`));
      });
    });

    return new CdpBrowser(proc, ws, userDataDir);
  } catch (err) {
    try {
      if (process.platform === "win32" && proc.pid) {
        execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: "ignore" });
      } else {
        proc.kill("SIGKILL");
      }
    } catch {}
    for (let i = 0; i < 6; i++) {
      try {
        if (fs.existsSync(userDataDir)) {
          fs.rmSync(userDataDir, { recursive: true, force: true });
        }
        break;
      } catch {
        await delay(100);
      }
    }
    throw err;
  }
}

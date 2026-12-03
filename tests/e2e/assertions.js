/**
 * Opaque-box E2E interaction and verification helpers for tiengtrungdema v3.4.0.
 */

export const IPAD_VIEWPORTS = [
  { name: "iPad Mini/9.7 Portrait (768x1024)", width: 768, height: 1024, mobile: true, hasTouch: true },
  { name: "iPad Mini/9.7 Landscape (1024x768)", width: 1024, height: 768, mobile: true, hasTouch: true },
  { name: "iPad Air Portrait (820x1180)", width: 820, height: 1180, mobile: true, hasTouch: true },
  { name: "iPad Air Landscape (1180x820)", width: 1180, height: 820, mobile: true, hasTouch: true },
  { name: "iPad Pro 12.9 Portrait (1024x1366)", width: 1024, height: 1366, mobile: true, hasTouch: true },
  { name: "iPad Pro 12.9 Landscape (1366x1024)", width: 1366, height: 1024, mobile: true, hasTouch: true }
];

export const HANZI_SEAL_AVATARS = ["学", "文", "语", "书", "墨", "茶", "雅", "德"];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function assert(cond, message) {
  if (!cond) {
    throw new Error(message || "Assertion failed");
  }
}

export function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      `${message ? message + ": " : ""}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

export function assertIncludes(haystack, needle, message) {
  if (typeof haystack !== "string" || !haystack.includes(needle)) {
    throw new Error(
      `${message ? message + ": " : ""}expected ${JSON.stringify(haystack)} to include ${JSON.stringify(needle)}`
    );
  }
}

export function assertMatch(str, regex, message) {
  if (typeof str !== "string" || !regex.test(str)) {
    throw new Error(
      `${message ? message + ": " : ""}expected ${JSON.stringify(str)} to match ${regex}`
    );
  }
}

export async function waitForSelector(page, selector, opts) {
  return page.waitForSelector(selector, opts);
}

export async function waitForFunction(page, fn, args, opts) {
  return page.waitForFunction(fn, args, opts);
}

export async function click(page, selector, opts) {
  return page.click(selector, opts);
}

export async function tap(page, selector, opts) {
  return page.tap(selector, opts);
}

export async function type(page, selector, text, opts) {
  return page.type(selector, text, opts);
}

export async function select(page, selector, value, opts) {
  return page.select(selector, value, opts);
}

export async function reloadAndWait(page, opts) {
  return page.reload(opts);
}

export async function getText(page, selector) {
  return page.eval((sel) => {
    const el = document.querySelector(sel);
    return el ? el.textContent.trim() : null;
  }, selector);
}

export async function getValue(page, selector) {
  return page.eval((sel) => {
    const el = document.querySelector(sel);
    return el ? el.value : null;
  }, selector);
}

export async function isVisible(page, selector) {
  return page.eval((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }, selector);
}

export function assertNoUncaughtErrors(page, contextLabel = "") {
  assertEqual(
    page.pageErrors.length,
    0,
    `${contextLabel ? contextLabel + " " : ""}Uncaught pageErrors: ${page.pageErrors.join(" | ")}`
  );
}

/**
 * Open an isolated BrowserContext page at baseUrl.
 */
export async function openFreshPage(ctx, options = {}) {
  const {
    viewport = { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false, hasTouch: false },
    blockedUrls = [],
    initScript = null,
    keepServiceWorker = false,
    seedStorage = null,
    onboard = false
  } = options;

  const page = await ctx.browser.newPage({
    viewport,
    blockedUrls,
    initScript,
    keepServiceWorker
  });

  if (seedStorage && typeof seedStorage === "object") {
    await page.goto(ctx.baseUrl, { waitForApp: false });
    await page.eval((entries) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) {
        if (v !== null && v !== undefined) {
          localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
        }
      }
    }, seedStorage);
    await page.reload({ ignoreCache: false });
  } else {
    await page.goto(ctx.baseUrl);
  }

  if (onboard) {
    await onboardUser(page, typeof onboard === "object" ? onboard : {});
  }

  return page;
}

/**
 * Complete the first-visit onboarding modal through real DOM inputs.
 */
export async function onboardUser(
  page,
  {
    name = "Minh Anh",
    currentLevel = "level_0",
    targetLevel = "target_hsk2",
    avatar = "学",
    fallbackFirstAvatar = true
  } = {}
) {
  await page.waitForSelector("#onboardingModal", { visible: true, timeout: 4000 });
  await page.type("#inputUserName", name, { clear: true });
  await page.select("#inputCurrentLevel", currentLevel);
  if (targetLevel) {
    await page.select("#inputTargetLevel", targetLevel);
  }

  const exactSelector = `.avatar-choice-btn[data-avatar="${avatar}"]`;
  const hasExact = await page.eval((sel) => Boolean(document.querySelector(sel)), exactSelector);
  if (hasExact) {
    await page.click(exactSelector);
  } else if (fallbackFirstAvatar) {
    await page.click(".avatar-choice-btn");
  } else {
    throw new Error(`Avatar choice "${avatar}" not found in #onboardingModal`);
  }

  await page.click('#onboardingForm button[type="submit"]');
  await page.waitForFunction(
    () => {
      const m = document.getElementById("onboardingModal");
      return !m || getComputedStyle(m).display === "none";
    },
    [],
    { timeout: 3000 }
  );
}

/**
 * Switch tab via visible desktop/tablet tab bar or mobile bottom nav / More menu.
 */
export async function switchTab(page, tabId) {
  const desktopBtnVisible = await isVisible(page, `.nav-tabs-wrapper .tab-btn[data-tab="${tabId}"]`);
  if (desktopBtnVisible) {
    await page.click(`.nav-tabs-wrapper .tab-btn[data-tab="${tabId}"]`);
  } else {
    const mobileBtnSel = `.mobile-bottom-nav .mobile-nav-btn[data-tab="${tabId}"]`;
    if (await isVisible(page, mobileBtnSel)) {
      await page.click(mobileBtnSel);
    } else {
      await page.click("#btnOpenMobileMenu");
      await page.waitForSelector("#mobileMenuModal", { visible: true, timeout: 2000 });
      await page.click(`.mobile-menu-item[data-tab="${tabId}"]`);
    }
  }
  await page.waitForFunction(
    (id) => {
      const pane = document.getElementById(id);
      if (!pane || !pane.classList.contains("active")) return false;
      return parseFloat(getComputedStyle(pane).opacity || "1") >= 0.99;
    },
    [tabId],
    { timeout: 2500 }
  );
  await sleep(40);
}

/**
 * Check that rendered UI contains zero decorative emojis or ornamental symbols (R1).
 * Allows Hanzi (\u4E00-\u9FFF), CJK punctuation, Pinyin tones, Vietnamese, ASCII, and .tone-contour-guide SVG.
 */
export async function checkZeroDecorativeEmojis(page, { scopeSelector = "body", includeInputs = true } = {}) {
  const hits = await page.eval(
    (scopeSel, scanInputs) => {
      const root = document.querySelector(scopeSel);
      if (!root) return [{ selector: scopeSel, reason: "Scope not found" }];

      const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u200D]/u;
      const bannedExtra = new Set([
        "⭐", "☆", "★", "✕", "✓", "✔", "✘", "➔", "➜", "➤", "☰", "⛶", "🗗",
        "🔥", "🎯", "🎉", "🏆", "🎓", "⚠", "📖", "🚀", "🔒", "🔓", "🔍", "🔊",
        "👥", "⚡", "📝", "🔑", "📊", "☁", "📥", "💾", "📋", "⚙", "➕", "👁",
        "🙈", "🤐", "🧭", "🃏", "✍", "🎙", "🐼", "🐉", "🏮", "🀄", "📜", "🥟",
        "🍵", "🏯", "💡", "📍", "🗺", "⏱", "🎁", "👤", "🌓", "⌨", "🗂", "📰",
        "💼", "🗣", "🌱", "🖋"
      ]);

      const describeEl = (el) => {
        if (!el) return "";
        const id = el.id ? `#${el.id}` : "";
        const cls =
          typeof el.className === "string" && el.className.trim()
            ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
            : "";
        return `${el.tagName.toLowerCase()}${id}${cls}`;
      };

      const isActuallyVisible = (el) => {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const s = getComputedStyle(cur);
          if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) {
            return false;
          }
          if (cur.classList.contains("card-back") || cur.classList.contains("card-front")) {
            const wrap = cur.closest(".flashcard-3d-wrap");
            if (wrap) {
              const flipped = wrap.classList.contains("flipped");
              if (flipped && cur.classList.contains("card-front")) return false;
              if (!flipped && cur.classList.contains("card-back")) return false;
            }
          }
          cur = cur.parentElement;
        }
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };

      const findMatch = (str) => {
        if (!str) return null;
        const m = str.match(emojiRegex);
        if (m) return m[0];
        for (const ch of str) {
          if (bannedExtra.has(ch)) return ch;
        }
        return null;
      };

      const found = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent) continue;
        const tag = parent.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") continue;
        if (parent.closest(".tone-contour-guide svg")) continue;
        const txt = node.nodeValue;
        if (!txt || !txt.trim()) continue;
        if (!isActuallyVisible(parent)) continue;

        const bad = findMatch(txt);
        if (bad) {
          found.push({
            selector: describeEl(parent),
            char: bad,
            codePoint: "U+" + bad.codePointAt(0).toString(16).toUpperCase(),
            snippet: txt.trim().slice(0, 80)
          });
          if (found.length >= 25) break;
        }
      }

      if (scanInputs && found.length < 25) {
        const controls = root.querySelectorAll("input, textarea, select option");
        for (const ctrl of controls) {
          if (ctrl.tagName === "INPUT" && (ctrl.type || "").toLowerCase() === "hidden") continue;
          const host = ctrl.tagName === "OPTION" ? ctrl.closest("select") : ctrl;
          if (!host || !isActuallyVisible(host)) continue;
          const textsToCheck = [
            ctrl.getAttribute("placeholder") || "",
            ctrl.tagName === "INPUT" || ctrl.tagName === "TEXTAREA" ? ctrl.value || "" : "",
            ctrl.tagName === "OPTION" ? ctrl.textContent || "" : ""
          ];
          for (const t of textsToCheck) {
            const bad = findMatch(t);
            if (bad) {
              found.push({
                selector: describeEl(ctrl),
                char: bad,
                codePoint: "U+" + bad.codePointAt(0).toString(16).toUpperCase(),
                snippet: t.trim().slice(0, 80)
              });
              break;
            }
          }
          if (found.length >= 25) break;
        }
      }

      return found;
    },
    scopeSelector,
    includeInputs
  );

  if (hits.length > 0) {
    const details = hits.map((h) => `${h.selector}: "${h.char}" (${h.codePoint}) in "${h.snippet}"`).join("; ");
    throw new Error(`Found ${hits.length} decorative emoji/icon(s) in ${scopeSelector}: ${details}`);
  }
}

/**
 * Compute WCAG 2.1 contrast ratio across visible text nodes inside rootSelector.
 */
export async function checkWcagContrast(page, { rootSelector = "body" } = {}) {
  const result = await page.eval((rootSel) => {
    const root = document.querySelector(rootSel);
    if (!root) return { checked: 0, failures: [{ selector: rootSel, reason: "Root not found" }] };

    const parseRgba = (str) => {
      if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
      const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
      if (!m) return null;
      return {
        r: parseFloat(m[1]),
        g: parseFloat(m[2]),
        b: parseFloat(m[3]),
        a: m[4] !== undefined ? parseFloat(m[4]) : 1
      };
    };

    const composite = (fg, bg) => {
      const a = fg.a + bg.a * (1 - fg.a);
      if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
      return {
        r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
        g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
        b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
        a
      };
    };

    const luminance = ({ r, g, b }) => {
      const lin = (c) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };

    const contrastRatio = (c1, c2) => {
      const l1 = luminance(c1);
      const l2 = luminance(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const isVisibleTextEl = (el) => {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const s = getComputedStyle(cur);
        if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) {
          return false;
        }
        if (cur.classList.contains("card-back") || cur.classList.contains("card-front")) {
          const wrap = cur.closest(".flashcard-3d-wrap");
          if (wrap) {
            const flipped = wrap.classList.contains("flipped");
            if (flipped && cur.classList.contains("card-front")) return false;
            if (!flipped && cur.classList.contains("card-back")) return false;
          }
        }
        cur = cur.parentElement;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const extractGradientColors = (bgImg) => {
      if (!bgImg || bgImg === "none" || !bgImg.includes("gradient")) return [];
      const matches = bgImg.match(/rgba?\([^)]+\)/gi) || [];
      return matches.map(parseRgba).filter(Boolean);
    };

    const resolveEffectiveBackgrounds = (el) => {
      const chain = [];
      let cur = el;
      while (cur && cur.nodeType === 1) {
        chain.unshift(cur);
        cur = cur.parentElement;
      }

      const theme = document.documentElement.getAttribute("data-theme");
      let bg = theme === "dark" ? { r: 9, g: 13, b: 22, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
      let gradientStops = [];

      for (const node of chain) {
        const cs = getComputedStyle(node);
        const nodeBg = parseRgba(cs.backgroundColor);
        if (nodeBg && nodeBg.a > 0) {
          bg = composite(nodeBg, bg);
        }
        const stops = extractGradientColors(cs.backgroundImage);
        if (stops.length > 0) {
          gradientStops = stops.map((s) => composite(s, bg));
        } else if (nodeBg && nodeBg.a >= 0.99) {
          gradientStops = [];
        }
      }

      return gradientStops.length > 0 ? gradientStops : [bg];
    };

    const resolveCumulativeOpacity = (el) => {
      let op = 1;
      let cur = el;
      while (cur && cur.nodeType === 1) {
        op *= parseFloat(getComputedStyle(cur).opacity || "1");
        cur = cur.parentElement;
      }
      return op;
    };

    const describeEl = (el) => {
      const id = el.id ? `#${el.id}` : "";
      const cls =
        typeof el.className === "string" && el.className.trim()
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
          : "";
      return `${el.tagName.toLowerCase()}${id}${cls}`;
    };

    const checkedEls = new Set();
    const failures = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;

    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el || checkedEls.has(el)) continue;
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "SVG") continue;
      if (el.closest("svg")) continue;
      if (el.disabled) continue;

      const cs = getComputedStyle(el);
      if (cs.color === "transparent" || parseRgba(cs.color)?.a === 0) continue;
      if (!isVisibleTextEl(el)) continue;

      checkedEls.add(el);

      const fgRaw = parseRgba(cs.color);
      if (!fgRaw) continue;

      const cumOpacity = resolveCumulativeOpacity(el);
      const bgs = resolveEffectiveBackgrounds(el);
      const fontSize = parseFloat(cs.fontSize) || 16;
      const fontWeight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === "bold" ? 700 : 400);
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const minRequired = isLarge ? 3.0 : 4.5;

      let minRatio = Infinity;
      let worstBg = bgs[0];
      for (const bg of bgs) {
        const fgEffective = composite({ ...fgRaw, a: fgRaw.a * cumOpacity }, bg);
        const ratio = contrastRatio(fgEffective, bg);
        if (ratio < minRatio) {
          minRatio = ratio;
          worstBg = bg;
        }
      }

      if (minRatio < minRequired) {
        failures.push({
          selector: describeEl(el),
          text: el.textContent.trim().replace(/\s+/g, " ").slice(0, 50),
          ratio: Number(minRatio.toFixed(2)),
          required: minRequired,
          fg: cs.color,
          bg: `rgb(${Math.round(worstBg.r)}, ${Math.round(worstBg.g)}, ${Math.round(worstBg.b)})`,
          opacity: Number(cumOpacity.toFixed(2))
        });
      }
    }

    return { checked: checkedEls.size, failures };
  }, rootSelector);

  if (result.failures.length > 0) {
    const sample = result.failures
      .slice(0, 8)
      .map((f) => `${f.selector} "${f.text}" (${f.ratio}:1 < ${f.required}:1, fg=${f.fg}, bg=${f.bg}, op=${f.opacity})`)
      .join(" | ");
    throw new Error(
      `WCAG AA contrast failed on ${result.failures.length}/${result.checked} elements in ${rootSelector}: ${sample}`
    );
  }
  return result;
}

/**
 * Verify visible interactive controls matching selectors satisfy >= 44x44px touch target size.
 */
export async function checkTouchTargets(page, selectors) {
  const selList = Array.isArray(selectors) ? selectors : [selectors];
  const failures = await page.eval((list) => {
    const bad = [];
    const seen = new Set();

    const isShown = (el) => {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const s = getComputedStyle(cur);
        if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) {
          return false;
        }
        cur = cur.parentElement;
      }
      return true;
    };

    for (const sel of list) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (seen.has(el) || !isShown(el)) continue;
        seen.add(el);
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.width < 43.9 || r.height < 43.9) {
          const id = el.id ? `#${el.id}` : "";
          const cls = typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
          bad.push({
            selector: `${el.tagName.toLowerCase()}${id}${cls}`,
            width: Number(r.width.toFixed(1)),
            height: Number(r.height.toFixed(1)),
            text: (el.textContent || "").trim().slice(0, 30)
          });
        }
      }
    }
    return bad;
  }, selList);

  if (failures.length > 0) {
    const details = failures
      .slice(0, 10)
      .map((f) => `${f.selector} ("${f.text}")=${f.width}x${f.height}px`)
      .join(" | ");
    throw new Error(`Touch targets below 44x44px (${failures.length}): ${details}`);
  }
}

export async function checkNoHorizontalOverflow(page) {
  const dims = await page.eval(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyScrollWidth: document.body.scrollWidth
  }));
  assert(
    dims.scrollWidth <= dims.innerWidth,
    `Horizontal overflow detected: scrollWidth=${dims.scrollWidth} > innerWidth=${dims.innerWidth}`
  );
}

export async function drawCanvasPenStroke(page, selector, normPoints, opts) {
  return page.dispatchPenStroke(selector, normPoints, opts);
}

export async function drawCanvasTouchStroke(page, selector, normPoints, opts) {
  return page.dispatchTouchStroke(selector, normPoints, opts);
}

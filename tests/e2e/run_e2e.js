/**
 * CLI E2E Test Runner for tiengtrungdema v3.4.0 (Tiers 1-4).
 *
 * Usage:
 *   node tests/e2e/run_e2e.js --tier=1|2|3|4|all [--filter=<substr>] [--json] [--timeout=<ms>] [--headed]
 *
 * Exit codes:
 *   0 = all selected tests passed
 *   1 = one or more test assertions failed
 *   2 = harness / browser / server infrastructure error
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startStaticServer } from "./server.js";
import { launchBrowser } from "./cdp_client.js";
import { TIER1_TESTS } from "./tier1_features.js";
import { TIER2_TESTS } from "./tier2_boundaries.js";
import { TIER3_TESTS } from "./tier3_cross_feature.js";
import { TIER4_TESTS } from "./tier4_scenarios.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const opts = {
    tier: "all",
    filter: "",
    json: false,
    timeout: 75000,
    headed: false
  };
  for (const arg of argv) {
    if (arg.startsWith("--tier=")) opts.tier = arg.slice(7).trim().toLowerCase();
    else if (arg.startsWith("--filter=")) opts.filter = arg.slice(9).trim().toLowerCase();
    else if (arg === "--json") opts.json = true;
    else if (arg.startsWith("--timeout=")) {
      const n = parseInt(arg.slice(10), 10);
      if (Number.isFinite(n) && n > 0) opts.timeout = n;
    } else if (arg === "--headed") opts.headed = true;
  }
  return opts;
}

function cleanupStaleTempDirs() {
  try {
    for (const entry of fs.readdirSync(__dirname)) {
      if (entry.startsWith(".tmp_")) {
        try {
          fs.rmSync(path.join(__dirname, entry), { recursive: true, force: true });
        } catch {}
      }
    }
  } catch {}
}

function selectTests(tier, filter) {
  const groups = [
    { tier: 1, label: "Tier 1: Feature Coverage", tests: TIER1_TESTS },
    { tier: 2, label: "Tier 2: Boundary & Corner Cases", tests: TIER2_TESTS },
    { tier: 3, label: "Tier 3: Cross-Feature Combinations", tests: TIER3_TESTS },
    { tier: 4, label: "Tier 4: Real-World Scenarios", tests: TIER4_TESTS }
  ];

  const selected = [];
  for (const g of groups) {
    if (tier !== "all" && String(g.tier) !== tier) continue;
    for (const t of g.tests) {
      if (filter) {
        const hay = `${t.id} ${t.area} ${t.name}`.toLowerCase();
        if (!hay.includes(filter)) continue;
      }
      selected.push({ ...t, tier: g.tier, tierLabel: g.label });
    }
  }
  return selected;
}

async function runWithTimeout(fn, timeoutMs, testId) {
  let timer = null;
  const taskPromise = Promise.resolve().then(() => fn());
  taskPromise.catch(() => {});
  try {
    return await Promise.race([
      taskPromise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Test ${testId} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function emitHarnessError(opts, message, details = {}) {
  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          status: "harness_error",
          tier: opts.tier,
          filter: opts.filter || null,
          error: message,
          ...details
        },
        null,
        2
      )
    );
  } else {
    console.error(message);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!["1", "2", "3", "4", "all"].includes(opts.tier)) {
    emitHarnessError(opts, `Invalid --tier=${opts.tier}. Expected 1, 2, 3, 4, or all.`);
    process.exit(2);
  }

  cleanupStaleTempDirs();

  const tests = selectTests(opts.tier, opts.filter);
  if (tests.length === 0) {
    emitHarnessError(opts, `No tests matched (--tier=${opts.tier}, --filter=${opts.filter}).`);
    process.exit(2);
  }

  let serverHandle = null;
  let browser = null;

  const sigHandler = async () => {
    try { await browser?.close(); } catch {}
    try { await serverHandle?.close(); } catch {}
    cleanupStaleTempDirs();
    process.exit(2);
  };
  process.once("SIGINT", sigHandler);
  process.once("SIGTERM", sigHandler);

  const suiteStart = Date.now();
  try {
    serverHandle = await startStaticServer();
    browser = await launchBrowser({ headed: opts.headed });
  } catch (infraErr) {
    try { await browser?.close(); } catch {}
    try { await serverHandle?.close(); } catch {}
    cleanupStaleTempDirs();
    if (opts.json) {
      console.log(JSON.stringify({ status: "harness_error", error: infraErr.message }, null, 2));
    } else {
      console.error(`[HARNESS ERROR] Failed to start server/browser: ${infraErr.stack || infraErr.message}`);
    }
    process.exit(2);
  }

  const ctx = {
    baseUrl: serverHandle.url,
    browser
  };

  const results = [];
  if (!opts.json) {
    console.log(`=== tiengtrungdema E2E Suite (${tests.length} tests, tier=${opts.tier}) ===`);
    console.log(`Server: ${ctx.baseUrl}`);
  }

  let currentTier = null;
  try {
    for (const test of tests) {
      if (!opts.json && test.tier !== currentTier) {
        currentTier = test.tier;
        console.log(`\n--- ${test.tierLabel} ---`);
      }

      const tStart = Date.now();
      let status = "pass";
      let errorMsg = null;

      try {
        await runWithTimeout(() => test.run(ctx), opts.timeout, test.id);
      } catch (err) {
        status = "fail";
        errorMsg = err?.message || String(err);
      } finally {
        await browser.closeActivePages().catch(() => {});
      }

      const durationMs = Date.now() - tStart;
      results.push({
        id: test.id,
        tier: test.tier,
        area: test.area,
        name: test.name,
        status,
        durationMs,
        error: errorMsg
      });

      if (!opts.json) {
        const tag = status === "pass" ? "PASS" : "FAIL";
        console.log(`[${tag}] ${test.id} (${test.area}) ${test.name} [${durationMs}ms]`);
        if (errorMsg) {
          console.log(`       -> ${errorMsg}`);
        }
      }
    }
  } finally {
    try { await browser.close(); } catch {}
    try { await serverHandle.close(); } catch {}
    cleanupStaleTempDirs();
  }

  const totalDurationMs = Date.now() - suiteStart;
  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.length - passed;

  const byTier = {};
  for (const r of results) {
    if (!byTier[r.tier]) byTier[r.tier] = { total: 0, passed: 0, failed: 0 };
    byTier[r.tier].total += 1;
    if (r.status === "pass") byTier[r.tier].passed += 1;
    else byTier[r.tier].failed += 1;
  }

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          status: failed === 0 ? "pass" : "fail",
          tier: opts.tier,
          filter: opts.filter || null,
          total: results.length,
          passed,
          failed,
          durationMs: totalDurationMs,
          byTier,
          results
        },
        null,
        2
      )
    );
  } else {
    console.log("\n=== E2E Summary ===");
    for (const [t, counts] of Object.entries(byTier)) {
      console.log(`Tier ${t}: ${counts.passed}/${counts.total} passed (${counts.failed} failed)`);
    }
    console.log(`Total: ${passed}/${results.length} passed, ${failed} failed in ${(totalDurationMs / 1000).toFixed(2)}s`);
  }

  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  cleanupStaleTempDirs();
  const wantsJson = process.argv.slice(2).includes("--json");
  if (wantsJson) {
    console.log(
      JSON.stringify(
        {
          status: "harness_error",
          error: err?.message || String(err)
        },
        null,
        2
      )
    );
  } else {
    console.error("[HARNESS CRASH]", err?.stack || err);
  }
  process.exit(2);
});

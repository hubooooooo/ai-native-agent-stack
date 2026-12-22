#!/usr/bin/env node
/**
 * Production Data Sanitizer & GIF First-Frame Poster Generator
 *
 * Idempotent pipeline for static production deployment:
 *   1. Generates lightweight JPEG first-frame posters (<name>_poster.jpg) via macOS `sips`
 *      for every `type === "gif"` entry in `data/catalog.json`, validates JPEG output,
 *      injects `"poster"` field backwards-compatibly, and syncs `data/catalog.js`.
 *   2. Sanitizes `data/reuse-profiles.json` & `data/reuse-profiles.js`:
 *      - Strips residual `componentSources` (already lazy-loaded via `data/reuse-sources/{id}.js`)
 *      - Strips CSS block comments & normalizes multiline whitespace in `tokens.cssVars` / `tokens.cssBlock`
 *      - Fixes false-positive `framework` labels (e.g. `Swift / SwiftUI` on non-Swift repos, `Dash` substring collisions, docs-site `Astro` on pure Swift apps)
 *      - Annotates every component with `"kind"` (`"web"` | `"native"` | `"ui-logic"` | `"script"`) and demotes misc download/check/scratch scripts to the end
 *      - Annotates every profile with `"licenseTier"` (`"green"` | `"yellow"` | `"red"`)
 *      - Escapes `<` as `\u003c` in JS bundles to prevent `<script>` tag closure hazards
 *
 * Usage:
 *   node scripts/clean-for-prod.mjs
 *   node scripts/clean-for-prod.mjs --force-posters
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const SOURCES_DIR = path.join(DATA_DIR, "reuse-sources");
const CATALOG_JSON_PATH = path.join(DATA_DIR, "catalog.json");
const CATALOG_JS_PATH = path.join(DATA_DIR, "catalog.js");
const PROFILES_JSON_PATH = path.join(DATA_DIR, "reuse-profiles.json");
const PROFILES_JS_PATH = path.join(DATA_DIR, "reuse-profiles.js");

const FORCE_POSTERS = process.argv.includes("--force-posters");

// Safe JS literal serializer: escapes `<` -> `\u003c` plus U+2028 / U+2029
function toSafeJsJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// Strip CSS /* ... */ comments while respecting quoted strings
function stripCssComments(text) {
  const s = String(text || "");
  let out = "";
  let i = 0;
  let quote = "";
  while (i < s.length) {
    const ch = s[i];
    if (quote) {
      out += ch;
      if (ch === "\\") {
        out += s[i + 1] || "";
        i += 2;
        continue;
      }
      if (ch === quote) quote = "";
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === "/" && s[i + 1] === "*") {
      const end = s.indexOf("*/", i + 2);
      i = end === -1 ? s.length : end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function cleanCssValue(raw) {
  return stripCssComments(raw)
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();
}

function getPosterStddev(absPath) {
  try {
    const py =
      "import sys; from PIL import Image, ImageStat; " +
      "im = Image.open(sys.argv[1]).convert('RGB'); " +
      "st = ImageStat.Stat(im).stddev; " +
      "print(sum(st)/len(st))";
    const out = execFileSync("python3", ["-c", py, absPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    const val = Number(out);
    return Number.isFinite(val) ? val : 99;
  } catch {
    return 99;
  }
}

function rescueBlankGifPoster(absGifPath, absPosterPath) {
  const py = [
    "import sys",
    "from PIL import Image, ImageStat",
    "im = Image.open(sys.argv[1])",
    "n = getattr(im, 'n_frames', 1)",
    "best_std, best_frame = -1.0, None",
    "step = max(1, n // 24)",
    "for idx in range(0, n, step):",
    "    im.seek(idx)",
    "    rgb = im.convert('RGB')",
    "    std = sum(ImageStat.Stat(rgb).stddev) / 3.0",
    "    if std > best_std:",
    "        best_std, best_frame = std, rgb.copy()",
    "if best_frame is not None:",
    "    best_frame.save(sys.argv[2], format='JPEG', quality=78, optimize=True)",
  ].join("\n");
  execFileSync("python3", ["-c", py, absGifPath, absPosterPath], {
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function validateJpegWithSips(absPath) {
  if (!fs.existsSync(absPath)) return false;
  const stat = fs.statSync(absPath);
  if (!stat.isFile() || stat.size < 512) return false;
  try {
    const out = execFileSync("sips", ["-g", "format", absPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (!/format:\s*jpeg\b/i.test(out)) return false;
    return getPosterStddev(absPath) >= 6.0;
  } catch {
    return false;
  }
}

function generatePosterWithSips(absGifPath, absPosterPath) {
  execFileSync(
    "sips",
    ["-s", "format", "jpeg", "-s", "formatOptions", "78", absGifPath, "--out", absPosterPath],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  // If frame 0 of the animated GIF is a blank solid fade-in screen, pick the richest UI frame via Pillow
  if (getPosterStddev(absPosterPath) < 6.0) {
    rescueBlankGifPoster(absGifPath, absPosterPath);
  }
  const sipsOut = execFileSync("sips", ["-g", "format", absPosterPath], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (!/format:\s*jpeg\b/i.test(sipsOut)) {
    throw new Error(`Poster validation failed for ${absPosterPath}`);
  }
}

// Component extension & path classification
const WEB_EXTS = new Set([".tsx", ".jsx", ".vue", ".svelte", ".html", ".css", ".scss"]);
const NATIVE_EXTS = new Set([".swift", ".dart", ".kt", ".rs", ".qml"]);
// Token-aware UI keyword detection so "ui" does not false-match "build", "builtin", "quiet", etc.
const UI_LOGIC_PATH_RE =
  /(^|[\/_.-])(web|t|g|ag|a2|prompt|comfy|open|chat)?ui(s)?([\/_.-]|$)|(view|component|gradio|streamlit|chat|theme)/i;

function classifyComponentKind(relPath, basename) {
  const ext = path.extname(basename || relPath || "").toLowerCase();
  if (WEB_EXTS.has(ext)) return "web";
  if (NATIVE_EXTS.has(ext)) return "native";
  if (UI_LOGIC_PATH_RE.test(relPath || "")) return "ui-logic";
  return "script";
}

function isMiscUtilityScript(comp) {
  if (comp.kind !== "script") return false;
  const rel = comp.relPath || "";
  const base = comp.basename || path.basename(rel);
  if (/(^|\/)(scratch|\.github)\//i.test(rel)) return true;
  if (/^(download|check|benchmark|hatch_build|build_launcher|build_map|_auto_install)([_.-]|$)/i.test(base)) return true;
  if (/(^|\/)(download_|check_)/i.test(rel)) return true;
  return false;
}

// Read cached lazy source text (read-only! never modifies data/reuse-sources/)
function readCachedSourceBlob(repoId) {
  const fp = path.join(SOURCES_DIR, `${repoId}.js`);
  if (!fs.existsSync(fp)) return "";
  try {
    return fs.readFileSync(fp, "utf8");
  } catch {
    return "";
  }
}

// License tier classification
const GREEN_LICENSES = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "CC-BY-4.0",
]);
const COMMERCIAL_CLAUSE_IDS = new Set([
  "langgenius__dify",
  "open-webui__open-webui",
  "n8n-io__n8n",
]);
const COMMERCIAL_CLAUSE_REPOS = new Set([
  "langgenius/dify",
  "open-webui/open-webui",
  "n8n-io/n8n",
]);
const RED_LICENSE_RE = /(AGPL|LGPL|GPL|SSPL)/i;

function classifyLicenseTier(id, profile, catalogItem) {
  const rawLic = String(profile.license || catalogItem?.license || "").trim();
  if (COMMERCIAL_CLAUSE_IDS.has(id) || COMMERCIAL_CLAUSE_REPOS.has(profile.repo)) {
    return "yellow";
  }
  if (RED_LICENSE_RE.test(rawLic)) {
    return "red";
  }
  if (GREEN_LICENSES.has(rawLic)) {
    return "green";
  }
  return "yellow";
}

function processCatalogPosters() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_JSON_PATH, "utf8"));
  let gifCount = 0;
  let generatedCount = 0;
  let reusedCount = 0;
  let totalGifBytes = 0;
  let totalPosterBytes = 0;

  for (const item of catalog) {
    for (const img of item.images || []) {
      if (img.type !== "gif") continue;
      gifCount++;
      const parsed = path.posix.parse(img.path);
      const posterRel = path.posix.join(parsed.dir, `${parsed.name}_poster.jpg`);
      const absGif = path.join(ROOT, img.path);
      const absPoster = path.join(ROOT, posterRel);

      if (!fs.existsSync(absGif)) {
        throw new Error(`Missing GIF source file: ${absGif}`);
      }
      totalGifBytes += fs.statSync(absGif).size;

      if (!FORCE_POSTERS && validateJpegWithSips(absPoster)) {
        reusedCount++;
      } else {
        generatePosterWithSips(absGif, absPoster);
        generatedCount++;
      }

      totalPosterBytes += fs.statSync(absPoster).size;
      img.poster = posterRel;
    }
  }

  // Preserve original generatedAt date if catalog.js exists, or use current YYYY-MM-DD
  let generatedAtDate = new Date().toISOString().slice(0, 10);
  if (fs.existsSync(CATALOG_JS_PATH)) {
    const prevJs = fs.readFileSync(CATALOG_JS_PATH, "utf8");
    const m = prevJs.match(/"generatedAt"\s*:\s*"([^"]+)"/);
    if (m) generatedAtDate = m[1];
  }

  fs.writeFileSync(CATALOG_JSON_PATH, JSON.stringify(catalog, null, 2) + "\n", "utf8");
  const metaJson = toSafeJsJson({ generatedAt: generatedAtDate, total: catalog.length });
  const dataJson = toSafeJsJson(catalog);
  fs.writeFileSync(
    CATALOG_JS_PATH,
    `// Auto-generated by scripts/clean-for-prod.mjs (${generatedAtDate})\nwindow.CATALOG_META = ${metaJson};\nwindow.CATALOG_DATA = ${dataJson};\n`,
    "utf8",
  );

  return {
    catalog,
    gifCount,
    generatedCount,
    reusedCount,
    totalGifMB: (totalGifBytes / 1024 / 1024).toFixed(2),
    totalPosterMB: (totalPosterBytes / 1024 / 1024).toFixed(2),
    avgPosterKB: gifCount ? Math.round(totalPosterBytes / gifCount / 1024) : 0,
  };
}

function processReuseProfiles(catalog) {
  const beforeBytes = fs.statSync(PROFILES_JSON_PATH).size;
  const agg = JSON.parse(fs.readFileSync(PROFILES_JSON_PATH, "utf8"));
  const catMap = new Map(catalog.map((c) => [c.id, c]));

  let strippedSourcesCount = 0;
  let cleanedCssVarCount = 0;
  let cleanedCssRepoCount = 0;
  const frameworkFixes = [];
  const reorderedRepos = [];
  const kindTotals = { web: 0, native: 0, "ui-logic": 0, script: 0 };
  const licenseTotals = { green: 0, yellow: 0, red: 0 };

  for (const [id, p] of Object.entries(agg.repos || {})) {
    const catalogItem = catMap.get(id);

    // 1. Strip residual componentSources
    if ("componentSources" in p) {
      delete p.componentSources;
      strippedSourcesCount++;
    }

    // 2. Clean CSS variable values & rebuild cssBlock
    if (p.tokens && Array.isArray(p.tokens.cssVars)) {
      let repoTouched = false;
      const cleanedVars = [];
      for (const cv of p.tokens.cssVars) {
        const cleanedV = cleanCssValue(cv.v);
        if (cleanedV !== cv.v) {
          cleanedCssVarCount++;
          repoTouched = true;
        }
        if (cleanedV) {
          cleanedVars.push({ n: cv.n, v: cleanedV });
        }
      }
      p.tokens.cssVars = cleanedVars;
      const nextBlock = cleanedVars.map((cv) => `${cv.n}: ${cv.v};`).join("\n");
      if (p.tokens.cssBlock !== nextBlock) repoTouched = true;
      p.tokens.cssBlock = nextBlock;
      if (repoTouched) cleanedCssRepoCount++;
    }

    // 3. Fix misdetected framework tags
    const comps = Array.isArray(p.components) ? p.components : [];
    const lang = catalogItem?.language || "";
    const prevFw = Array.isArray(p.framework) ? [...p.framework] : [];
    let nextFw = [...prevFw];

    const hasSwiftComp = comps.some((c) => /\.swift$/i.test(c.relPath || c.basename || ""));
    const allSwiftComps = comps.length > 0 && comps.every((c) => /\.swift$/i.test(c.relPath || c.basename || ""));

    // 3a. False-positive "Swift / SwiftUI" on non-Swift repos with zero .swift components
    if (nextFw.includes("Swift / SwiftUI") && lang !== "Swift" && !hasSwiftComp) {
      nextFw = nextFw.filter((f) => f !== "Swift / SwiftUI");
    }

    // 3b. Pure Swift repos whose docs/companion web config caused web-only framework detection
    if (lang === "Swift" && allSwiftComps && !nextFw.includes("Swift / SwiftUI")) {
      nextFw = ["Swift / SwiftUI"];
    }

    // 3c. False-positive "Dash" from substring collision with "dashscope" / "dashboard"
    if (nextFw.includes("Dash")) {
      const srcBlob = readCachedSourceBlob(id);
      const usesPlotlyDash = /(?:^|\\n)\s*(?:import\s+dash\b|from\s+dash(?:\.|\s+import))/.test(srcBlob);
      if (!usesPlotlyDash) {
        nextFw = nextFw.filter((f) => f !== "Dash");
        if (nextFw.length === 0) {
          if (/(?:^|\\n)\s*(?:import\s+gradio\b|from\s+gradio(?:\.|\s+import))/.test(srcBlob)) {
            nextFw.push("Gradio");
          } else if (/(?:^|\\n)\s*(?:import\s+streamlit\b|from\s+streamlit(?:\.|\s+import))/.test(srcBlob)) {
            nextFw.push("Streamlit");
          }
        }
      }
    }

    // 3d. Fallback if empty after cleanup
    if (nextFw.length === 0) {
      nextFw = lang && lang !== "Unknown" ? [lang] : ["未知"];
    }
    nextFw = [...new Set(nextFw)];

    if (JSON.stringify(prevFw) !== JSON.stringify(nextFw)) {
      frameworkFixes.push({ id, from: prevFw, to: nextFw });
    }
    p.framework = nextFw;

    // 4. Annotate component `kind` and demote misc utility scripts when real UI files exist
    const annotatedComps = comps.map((c) => {
      const kind = classifyComponentKind(c.relPath, c.basename);
      return {
        relPath: c.relPath,
        basename: c.basename,
        lines: c.lines,
        size: c.size,
        truncated: Boolean(c.truncated),
        kind,
      };
    });

    const hasRealUi = annotatedComps.some(
      (c) => c.kind === "web" || c.kind === "native" || c.kind === "ui-logic",
    );
    let finalComps = annotatedComps;
    if (hasRealUi && annotatedComps.length > 1) {
      const beforeOrder = annotatedComps.map((c) => c.relPath).join("|");
      finalComps = [...annotatedComps].sort((a, b) => {
        const rank = (x) => (isMiscUtilityScript(x) ? 2 : x.kind === "script" ? 1 : 0);
        return rank(a) - rank(b);
      });
      const afterOrder = finalComps.map((c) => c.relPath).join("|");
      if (beforeOrder !== afterOrder) {
        reorderedRepos.push(id);
      }
    }
    for (const c of finalComps) {
      kindTotals[c.kind] = (kindTotals[c.kind] || 0) + 1;
    }
    p.components = finalComps;

    // 5. Annotate licenseTier
    const tier = classifyLicenseTier(id, p, catalogItem);
    p.licenseTier = tier;
    licenseTotals[tier] = (licenseTotals[tier] || 0) + 1;
  }

  agg.total = Object.keys(agg.repos || {}).length;
  fs.writeFileSync(PROFILES_JSON_PATH, JSON.stringify(agg, null, 2) + "\n", "utf8");
  const stamp = agg.generatedAt || new Date().toISOString();
  fs.writeFileSync(
    PROFILES_JS_PATH,
    `// Auto-generated by scripts/clean-for-prod.mjs (${stamp})\nwindow.REUSE_PROFILES=${toSafeJsJson(agg.repos)};\n`,
    "utf8",
  );

  const afterJsonBytes = fs.statSync(PROFILES_JSON_PATH).size;
  const afterJsBytes = fs.statSync(PROFILES_JS_PATH).size;

  return {
    totalProfiles: agg.total,
    beforeMB: (beforeBytes / 1024 / 1024).toFixed(2),
    afterJsonMB: (afterJsonBytes / 1024 / 1024).toFixed(2),
    afterJsMB: (afterJsBytes / 1024 / 1024).toFixed(2),
    strippedSourcesCount,
    cleanedCssVarCount,
    cleanedCssRepoCount,
    frameworkFixes,
    reorderedRepos,
    kindTotals,
    licenseTotals,
  };
}

function main() {
  console.log("🚀 Running clean-for-prod pipeline...\n");

  const posterStats = processCatalogPosters();
  console.log("🖼️  Task 1 — GIF First-Frame Posters & Catalog Sync:");
  console.log(`   GIF entries processed : ${posterStats.gifCount}`);
  console.log(`   Posters generated     : ${posterStats.generatedCount} (reused valid: ${posterStats.reusedCount})`);
  console.log(`   Original GIFs total   : ${posterStats.totalGifMB} MB`);
  console.log(`   Static posters total  : ${posterStats.totalPosterMB} MB (avg ~${posterStats.avgPosterKB} KB/poster)`);

  const profileStats = processReuseProfiles(posterStats.catalog);
  console.log("\n🧹 Task 2 — Reuse Profiles Sanitization:");
  console.log(`   Total profiles        : ${profileStats.totalProfiles}`);
  console.log(`   reuse-profiles.json   : ${profileStats.beforeMB} MB -> ${profileStats.afterJsonMB} MB (stripped componentSources: ${profileStats.strippedSourcesCount})`);
  console.log(`   reuse-profiles.js     : ${profileStats.afterJsMB} MB`);
  console.log(`   Cleaned CSS vars      : ${profileStats.cleanedCssVarCount} vars across ${profileStats.cleanedCssRepoCount} repos`);
  console.log(`   Framework fixes (${profileStats.frameworkFixes.length})   :`);
  for (const fx of profileStats.frameworkFixes) {
    console.log(`     - ${fx.id}: ${JSON.stringify(fx.from)} -> ${JSON.stringify(fx.to)}`);
  }
  console.log(`   Component kinds       : ${JSON.stringify(profileStats.kindTotals)}`);
  console.log(`   Misc scripts demoted  : ${profileStats.reorderedRepos.length} repos (${profileStats.reorderedRepos.join(", ") || "none"})`);
  console.log(`   License tiers         : ${JSON.stringify(profileStats.licenseTotals)}`);
  console.log("\n✅ clean-for-prod completed successfully.");
}

main();

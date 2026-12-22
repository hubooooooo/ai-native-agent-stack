#!/usr/bin/env node
/**
 * Dual-Source Screenshot & GIF Collector for AI-Native Frontend Gallery
 *
 * Usage:
 *   node scripts/collect.mjs              # Incremental run (skips repos with existing media)
 *   node scripts/collect.mjs --force      # Re-capture all repos
 *   node scripts/collect.mjs --limit 20   # Capture first N repos
 *
 * Scalable to 200-300+ repos: just add entries to repos.json and re-run!
 */

import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { chromium } from "playwright-core";

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const REPOS_PATH = path.join(ROOT, "repos.json");
const MEDIA_DIR = path.join(ROOT, "media");
const DATA_DIR = path.join(ROOT, "data");

const args = process.argv.slice(2);
const FORCE = args.includes("--force");

// 防呆：`--limit 20` 被粘成单个参数传进来时，indexOf 找不到精确的 "--limit"，
// 会被误判成「没加限制」从而跑全量。发现这种粘连写法直接报用法错误。
if (args.some((a) => a !== "--limit" && a.startsWith("--limit"))) {
  console.error("❌ 参数格式错误：--limit 后面要单独跟一个正整数，例如 --limit 20");
  process.exit(1);
}

const limitIdx = args.indexOf("--limit");
let LIMIT = Infinity;
if (limitIdx !== -1) {
  const raw = Number(args[limitIdx + 1]);
  if (!Number.isInteger(raw) || raw <= 0) {
    console.error("❌ --limit 需要一个正整数，例如：node scripts/collect.mjs --limit 20");
    process.exit(1);
  }
  LIMIT = raw;
}

// Find local Chrome / Chromium executable
function findBrowserExecutable() {
  const candidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  const cacheDir = path.join(process.env.HOME || "", "Library/Caches/ms-playwright");
  if (fs.existsSync(cacheDir)) {
    for (const d of fs.readdirSync(cacheDir)) {
      if (d.startsWith("chromium-")) {
        const macArm = path.join(cacheDir, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
        const macX64 = path.join(cacheDir, d, "chrome-mac/Chromium.app/Contents/MacOS/Chromium");
        if (fs.existsSync(macArm)) return macArm;
        if (fs.existsSync(macX64)) return macX64;
      }
    }
  }
  return null;
}

// Parse image dimensions from binary headers (PNG / JPEG / GIF / WebP)
function inspectImageBuffer(buf) {
  if (!buf || buf.length < 32) return null;

  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: "png", type: "image", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // GIF
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) {
    return { ext: "gif", type: "gif", width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // WebP
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    const chunk = buf.subarray(12, 16).toString("ascii");
    let width = 0, height = 0;
    if (chunk === "VP8X" && buf.length >= 30) {
      width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    } else if (chunk === "VP8 " && buf.length >= 30) {
      width = buf.readUInt16LE(26) & 0x3fff;
      height = buf.readUInt16LE(28) & 0x3fff;
    } else if (chunk === "VP8L" && buf.length >= 25) {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      width = 1 + (b0 | ((b1 & 0x3f) << 8));
      height = 1 + (((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10));
    }
    return { ext: "webp", type: "image", width, height };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { ext: "jpg", type: "image", height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      if (marker === 0xd9 || marker === 0xda) break;
      const segLen = buf.readUInt16BE(i + 2);
      if (segLen < 2) break;
      i += 2 + segLen;
    }
    return { ext: "jpg", type: "image", width: 800, height: 500 };
  }
  return null;
}

// URL noise patterns (badges, shields, logos, sponsors, trackers)
const BAD_URL_RE = new RegExp([
  "shields\\.io", "badgen\\.net", "badge", "trendshift\\.io", "star-history",
  "contrib\\.rocks", "codecov\\.io", "actions/workflows", "producthunt\\.com",
  "deepwiki\\.com", "vercel\\.com/button", "vercel\\.com/oss", "gitmcp\\.io",
  "opencollective", "sponsor", "patreon", "buymeacoffee", "ko-fi", "paypal",
  "discord\\.(gg|com)", "twitter\\.com", "x\\.com", "img\\.youtube", "youtu\\.be",
  "favicon", "wordmark", "trust-dark", "trust-light", "talk-to-", "download",
  "edgeone\\.png", "immitranslate", "apimart", "get\\.microsoft\\.com",
  "workweave\\.ai", "codewiki\\.google", "avatar", "star[_-]?us", "star[_-]?repo",
  "contributor", "participant", "activity", "\\.svg($|\\?|#)", "\\.mp4($|\\?)", "\\.mov($|\\?)"
].join("|"), "i");

const LOGO_URL_RE = /(^|[\/_-])(logo|icon|brand|mark|mascot)([\/_.-]|$)/i;
const GOOD_HINT_RE = /(screenshot|demo|preview|showcase|gallery|hero|canvas|dashboard|chat|interface|ui|app|dark|light|editor|workflow|overview|capture|screen|window|studio|\.gif)/i;

function normalizeReadmeImageUrl(rawUrl, repo) {
  let u = rawUrl.trim().replace(/^<|>$/g, "").replace(/#gh-(dark|light)-mode-only$/i, "");
  if (!u || u.startsWith("data:") || u.startsWith("mailto:") || u.startsWith("#")) return null;
  if (u.startsWith("http://") || u.startsWith("https://")) {
    // Convert github.com/owner/repo/blob/branch/path to raw.githubusercontent.com
    const blobMatch = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/);
    if (blobMatch) {
      const cleanPath = blobMatch[4].replace(/\?raw=true$/i, "");
      return `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${blobMatch[3]}/${cleanPath}`;
    }
    if (u.includes("github.com") && u.includes("?raw=true")) {
      return u;
    }
    return u;
  }
  // Relative path in repo
  const clean = u.replace(/^\.?\//, "");
  return `https://raw.githubusercontent.com/${repo.repo}/${repo.default_branch}/${clean}`;
}

function extractReadmeCandidates(markdown, repo) {
  const candidates = [];
  const seen = new Set();

  const add = (url, alt = "") => {
    const norm = normalizeReadmeImageUrl(url, repo);
    if (!norm || seen.has(norm)) return;
    if (BAD_URL_RE.test(norm) || BAD_URL_RE.test(alt)) return;
    if (LOGO_URL_RE.test(norm) && !GOOD_HINT_RE.test(norm) && !GOOD_HINT_RE.test(alt)) return;
    seen.add(norm);
    let score = 0;
    if (/\.gif($|\?)/i.test(norm)) score += 35;
    if (GOOD_HINT_RE.test(norm)) score += 25;
    if (GOOD_HINT_RE.test(alt)) score += 15;
    if (norm.includes("user-attachments/assets")) score += 20;
    if (norm.includes("opengraph") || norm.includes("banner") || norm.includes("cover")) score += 5;
    candidates.push({ url: norm, alt: alt.slice(0, 80), score });
  };

  // Markdown images: ![alt](url) — URL 允许含一层括号（如 img(1).png），否则会被截断导致下载 404
  for (const m of markdown.matchAll(/!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+["'][^"']*["'])?\)/g)) {
    add(m[2], m[1]);
  }
  // HTML <img> tags
  for (const m of markdown.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const srcM = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcM) continue;
    const altM = tag.match(/\balt\s*=\s*["']([^"']*)["']/i);
    const widthM = tag.match(/\bwidth\s*=\s*["']?(\d+)(%|px)?/i);
    if (widthM && widthM[2] !== "%" && Number(widthM[1]) < 260) continue; // skip small inline icons/logos (keep percentage widths like width="100%")
    add(srcM[1], altM ? altM[1] : "");
  }
  // HTML <source srcset="..."> inside <picture>
  for (const m of markdown.matchAll(/<source\b[^>]*\bsrcset\s*=\s*["']([^"'\s,]+)/gi)) {
    add(m[1], "picture-source");
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 10);
}

async function fetchReadme(repoFullName) {
  try {
    const { stdout } = await execFileAsync("gh", ["api", `repos/${repoFullName}/readme`], {
      maxBuffer: 10 * 1024 * 1024,
      timeout: 15000,
    });
    const parsed = JSON.parse(stdout);
    return Buffer.from(parsed.content || "", "base64").toString("utf8");
  } catch {
    return "";
  }
}

async function downloadBuffer(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/gif,image/png,image/jpeg,*/*;q=0.8",
      },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("text/html") || ct.includes("svg")) return null;
    const cl = Number(res.headers.get("content-length") || 0);
    if (cl > 16 * 1024 * 1024) return null; // skip >16MB giant gifs
    const ab = await res.arrayBuffer();
    if (ab.byteLength < 12 * 1024 || ab.byteLength > 16 * 1024 * 1024) return null;
    return Buffer.from(ab);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isCapturableHomepage(hp) {
  if (!hp) return false;
  let u = hp.trim();
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    const host = parsed.hostname.toLowerCase();
    const skipHosts = ["github.com", "npmjs.com", "www.npmjs.com", "pypi.org", "x.com", "twitter.com", "discord.gg", "discord.com", "youtube.com", "youtu.be", "t.me"];
    if (skipHosts.some((h) => host === h || host.endsWith("." + h))) return false;
    return parsed.toString();
  } catch {
    return false;
  }
}

function inferTags(repo) {
  const blob = `${repo.repo} ${repo.role} ${repo.summary} ${repo.description} ${repo.language} ${(repo.topics || []).join(" ")}`.toLowerCase();
  const tags = [];
  if (/\breact\b|nextjs|next\.js|shadcn|tsx/.test(blob)) tags.push("React");
  if (/\bvue\b|nuxt|shadcn-vue|element-plus/.test(blob)) tags.push("Vue");
  if (/\bsvelte\b/.test(blob)) tags.push("Svelte");
  if (/\bangular\b/.test(blob)) tags.push("Angular");
  if (/\bpython\b/.test(blob) || repo.language === "Python") tags.push("Python");
  if (/\btypescript\b/.test(blob) || repo.language === "TypeScript") tags.push("TypeScript");
  if (/\belectron\b|\btauri\b|desktop|桌面/.test(blob)) tags.push("Desktop");
  if (/\bmobile\b|ios|android|flutter|swiftui|harmonyos|移动端/.test(blob)) tags.push("Mobile");
  if (/\bmcp\b/.test(blob)) tags.push("MCP");
  if (/ag-ui|a2ui|a2a|\bacp\b/.test(blob)) tags.push("Protocol");
  if (/generative-ui|generative ui|genui|specstream/.test(blob)) tags.push("GenUI");
  if (/voice|audio|webrtc|realtime|speech|语音|音视频|live2d/.test(blob)) tags.push("Voice/Realtime");
  if (/hitl|approval|审批|共驾|human-in-the-loop/.test(blob)) tags.push("HITL");
  if (/canvas|workflow|node|flow|画布|编排/.test(blob)) tags.push("Canvas/Flow");
  if (/shadcn/.test(blob)) tags.push("shadcn/ui");
  return [...new Set(tags)].slice(0, 6);
}

async function collectReadmeImages(repo, repoMediaDir) {
  const md = await fetchReadme(repo.repo);
  if (!md) return [];
  const candidates = extractReadmeCandidates(md, repo);
  const saved = [];
  let idx = 1;

  for (const cand of candidates) {
    if (saved.length >= 3) break;
    const buf = await downloadBuffer(cand.url);
    if (!buf) continue;
    const meta = inspectImageBuffer(buf);
    if (!meta) continue;
    // Strict dimension & aspect ratio filter to kill logos/badges/strips
    if (meta.width < 340 || meta.height < 180) continue;
    const ratio = meta.width / Math.max(1, meta.height);
    if (ratio > 4.2 || ratio < 0.35) continue;

    const filename = `readme_${idx}.${meta.ext}`;
    fs.writeFileSync(path.join(repoMediaDir, filename), buf);
    saved.push({
      path: `media/${repo.id}/${filename}`,
      source: "readme",
      type: meta.type,
      width: meta.width,
      height: meta.height,
      label: meta.type === "gif" ? "README 动图" : `README 截图 ${idx}`,
      originUrl: cand.url,
    });
    idx++;
  }
  return saved;
}

async function captureLiveHomepage(browser, repo, repoMediaDir) {
  const url = isCapturableHomepage(repo.homepage);
  if (!url) return null;

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 14000 });
    await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(1600);

    // Check for bot walls / error pages / empty renders
    const check = await page.evaluate(() => {
      const title = (document.title || "").toLowerCase();
      const text = (document.body?.innerText || "").trim();
      const badTitle = /(just a moment|attention required|access denied|404|not found|error|cloudflare|verify you are human|domain for sale)/i.test(title);
      const badBody = /(verify you are human|checking your browser|enable javascript and cookies|this domain is for sale)/i.test(text.slice(0, 500));
      return { bad: badTitle || badBody, textLen: text.length, title: document.title || "" };
    });
    if (check.bad) return null;

    const filename = "live_home.jpg";
    const fullPath = path.join(repoMediaDir, filename);
    await page.screenshot({ path: fullPath, type: "jpeg", quality: 84, fullPage: false, timeout: 10000 });
    const stat = fs.statSync(fullPath);
    if (stat.size < 18 * 1024) {
      // Nearly blank single-color page
      fs.unlinkSync(fullPath);
      return null;
    }
    return {
      path: `media/${repo.id}/${filename}`,
      source: "live",
      type: "image",
      width: 1440,
      height: 900,
      label: "官网 / Demo 实拍",
      originUrl: url,
    };
  } catch {
    return null;
  } finally {
    await context.close().catch(() => {});
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function runner() {
    while (true) {
      const i = nextIdx++;
      if (i >= items.length) break;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, runner));
  return results;
}

async function main() {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const allRepos = JSON.parse(fs.readFileSync(REPOS_PATH, "utf8"));
  const repos = Number.isFinite(LIMIT) ? allRepos.slice(0, LIMIT) : allRepos;
  const existingCatalogPath = path.join(DATA_DIR, "catalog.json");
  // 始终加载：既用于增量跳过，也用于合并写回（--limit 跑完不能把 catalog 截断）
  const existingMap = new Map();
  if (fs.existsSync(existingCatalogPath)) {
    try {
      for (const item of JSON.parse(fs.readFileSync(existingCatalogPath, "utf8"))) {
        existingMap.set(item.id, item);
      }
    } catch {}
  }

  console.log(`\n📦 Processing ${repos.length} repositories (force=${FORCE})...`);

  // Phase 1: README screenshot/GIF extraction (parallel pool of 12)
  console.log("🖼️  Phase 1/2: Extracting README product screenshots & GIFs...");
  const readmeMap = new Map();
  let p1Done = 0;
  await runPool(repos, 12, async (repo) => {
    const repoMediaDir = path.join(MEDIA_DIR, repo.id);
    fs.mkdirSync(repoMediaDir, { recursive: true });

    const prev = existingMap.get(repo.id);
    if (!FORCE && prev && Array.isArray(prev.images) && prev.images.some((im) => im.source === "readme" && fs.existsSync(path.join(ROOT, im.path)))) {
      readmeMap.set(repo.id, prev.images.filter((im) => im.source === "readme" && fs.existsSync(path.join(ROOT, im.path))));
    } else {
      const imgs = await collectReadmeImages(repo, repoMediaDir);
      readmeMap.set(repo.id, imgs);
    }
    p1Done++;
    if (p1Done % 15 === 0 || p1Done === repos.length) {
      console.log(`   README progress: ${p1Done}/${repos.length}`);
    }
  });

  // Phase 2: Headless Chrome capture of live homepage / demo URLs (parallel pool of 6)
  const exePath = findBrowserExecutable();
  const liveMap = new Map();
  if (exePath) {
    console.log(`🌐 Phase 2/2: Capturing live homepages/demos via headless browser (${path.basename(exePath)})...`);
    const browser = await chromium.launch({
      executablePath: exePath,
      headless: true,
      args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
    });
    let p2Done = 0;
    try {
      await runPool(repos, 8, async (repo) => {
        const repoMediaDir = path.join(MEDIA_DIR, repo.id);
        const prev = existingMap.get(repo.id);
        if (!FORCE && prev && Array.isArray(prev.images) && prev.images.some((im) => im.source === "live" && fs.existsSync(path.join(ROOT, im.path)))) {
          liveMap.set(repo.id, prev.images.find((im) => im.source === "live"));
        } else {
          const liveImg = await captureLiveHomepage(browser, repo, repoMediaDir);
          if (liveImg) liveMap.set(repo.id, liveImg);
        }
        p2Done++;
        if (p2Done % 15 === 0 || p2Done === repos.length) {
          console.log(`   Live capture progress: ${p2Done}/${repos.length}`);
        }
      });
    } finally {
      await browser.close();
    }
  } else {
    console.warn("⚠️  No local Chrome/Chromium found; skipping live homepage capture.");
  }

  // Assemble catalog — 本次只刷新跑过的仓库
  const refreshed = new Map();
  for (const repo of repos) {
    const readmeImgs = readmeMap.get(repo.id) || [];
    const liveImg = liveMap.get(repo.id) || null;
    // Order: README GIFs/screenshots first (most authentic product UI), then live homepage capture
    const images = [...readmeImgs, ...(liveImg ? [liveImg] : [])];
    refreshed.set(repo.id, {
      ...repo,
      tags: inferTags(repo),
      images,
      hasGif: images.some((i) => i.type === "gif"),
      hasLive: Boolean(liveImg),
      hasReadmeImg: readmeImgs.length > 0,
    });
  }

  // 合并写回：以 repos.json 为准，本次没跑的仓库沿用已有条目，
  // 这样 `--limit 20` 不会把已有的 282 个从 catalog 里抹掉。
  const catalog = [];
  for (const repo of allRepos) {
    const entry = refreshed.get(repo.id) || existingMap.get(repo.id);
    if (entry) catalog.push(entry);
  }
  console.log(`\n🧾 Catalog 合并完成：本次刷新 ${refreshed.size} 个，沿用已有 ${catalog.length - refreshed.size} 个，共 ${catalog.length} 个`);

  // Sort default: items with screenshots first, then stars desc
  catalog.sort((a, b) => {
    const ha = a.images.length > 0 ? 1 : 0;
    const hb = b.images.length > 0 ? 1 : 0;
    if (ha !== hb) return hb - ha;
    return (b.stars || 0) - (a.stars || 0);
  });

  fs.writeFileSync(path.join(DATA_DIR, "catalog.json"), JSON.stringify(catalog, null, 2));
  // 内联进 <script> 的 JSON 必须转义 "</"，否则 description / alt 里出现 </script> 会让整个画廊白屏
  const inlineCatalog = JSON.stringify(catalog).replace(/<\//g, "<\\/");
  fs.writeFileSync(
    path.join(DATA_DIR, "catalog.js"),
    `// Auto-generated by scripts/collect.mjs (${new Date().toISOString().slice(0, 10)})\nwindow.CATALOG_META = ${JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), total: catalog.length })};\nwindow.CATALOG_DATA = ${inlineCatalog};\n`
  );

  const withAny = catalog.filter((x) => x.images.length > 0).length;
  const withGif = catalog.filter((x) => x.hasGif).length;
  const withLive = catalog.filter((x) => x.hasLive).length;
  const withReadme = catalog.filter((x) => x.hasReadmeImg).length;
  const missing = catalog.filter((x) => x.images.length === 0).map((x) => x.repo);

  console.log(`\n✅ Done! Catalog written to data/catalog.json & data/catalog.js`);
  console.log(`   Total repos:         ${catalog.length}`);
  console.log(`   With >=1 visual:     ${withAny}/${catalog.length}`);
  console.log(`   With README images:  ${withReadme}`);
  console.log(`   With animated GIF:   ${withGif}`);
  console.log(`   With Live Demo shot: ${withLive}`);
  if (missing.length) {
    console.log(`   Missing visuals (${missing.length}): ${missing.join(", ")}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

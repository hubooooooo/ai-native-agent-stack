#!/usr/bin/env node
/**
 * Reuse Profile Analyzer — 复用档案分析器
 *
 * For each repo marked `"reuse": true` in repos.json, build a "reuse profile":
 *   1. framework / styling / UI-kit facts        (from package.json / pyproject / Cargo / etc.)
 *   2. npm packages with verified install cmd    (registry.npmjs.org, repo-ownership verified)
 *   3. design tokens                             (CSS variables + tailwind theme snippet)
 *   4. key component source files                (cached locally for offline viewing)
 *
 * Outputs:
 *   reuse/{repoId}/profile.json          full per-repo profile (sources excluded)
 *   data/reuse-profiles.json             aggregate machine-readable
 *   data/reuse-profiles.js               window.REUSE_PROFILES (eager, small, file://-safe)
 *   data/reuse-sources/{repoId}.js       window.REUSE_SOURCES[id] (lazy per repo)
 *
 * Usage:
 *   node scripts/analyze-reuse.mjs              # incremental: repos with reuse:true, skip done
 *   node scripts/analyze-reuse.mjs --force      # re-analyze everything marked
 *   node scripts/analyze-reuse.mjs --ids a,b,c  # explicit repo ids (ignores reuse flag)
 *   node scripts/analyze-reuse.mjs --concurrency 8
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(import.meta.dirname, "..");
const REPOS_PATH = path.join(ROOT, "repos.json");
const DATA_DIR = path.join(ROOT, "data");
const REUSE_DIR = path.join(ROOT, "reuse");
const SOURCES_DIR = path.join(DATA_DIR, "reuse-sources");

const TOKEN = process.env.GITHUB_TOKEN || "";
const args = process.argv.slice(2);
const FORCE = args.includes("--force");

// 防呆：`--ids a,b` 被粘成单个参数时，indexOf 找不到精确的 "--ids"，
// 会被误判成「不限定仓库」从而重跑全量。发现粘连写法直接报用法错误。
if (args.some((a) => a !== "--ids" && a.startsWith("--ids"))) {
  console.error("❌ 参数格式错误：--ids 后面要单独跟逗号分隔的仓库 id");
  process.exit(1);
}

const idsIdx = args.indexOf("--ids");
const idsRaw = idsIdx !== -1 ? args[idsIdx + 1] : "";
const IDS_OVERRIDE = (idsRaw && !idsRaw.startsWith("-"))
  ? new Set(idsRaw.split(",").map((s) => s.trim()).filter(Boolean))
  : null;
if (idsIdx !== -1 && (!IDS_OVERRIDE || IDS_OVERRIDE.size === 0)) {
  console.error("❌ --ids 需要逗号分隔的仓库 id，例如：--ids CopilotKit__CopilotKit,n8n-io__n8n");
  process.exit(1);
}
const concIdx = args.indexOf("--concurrency");
const CONCURRENCY = concIdx !== -1 ? Math.max(1, Number(args[concIdx + 1]) || 8) : 8;

const MAX_COMPONENTS = 8;          // source files cached per repo
const MAX_COMP_SIZE = 30 * 1024;   // per-file cap before truncation
const MAX_CSS_FILES = 3;

const COMP_EXT = new Set([".tsx", ".jsx", ".svelte", ".vue", ".ts", ".js"]);
const UI_TEMPLATE_EXT = new Set([".tsx", ".jsx", ".svelte", ".vue"]);
const NATIVE_UI_EXT = new Set([".py", ".swift", ".rs", ".go", ".dart", ".kt", ".html"]);
const EXCLUDE_RE = /(^|\/)(node_modules|\.next|dist|build|out|vendor|coverage|__tests__|test|tests|spec|__snapshots__|\.storybook|fixtures|examples|migrations|alembic|locales|i18n|generated|__pycache__|target)(\/|$)|\.test\.|\.spec\.|\.stories\.|\.d\.ts$|\.min\.(js|css)$|(^|\/)(mock|mocks)(\/|$)/i;
const KEYWORDS = ["chat", "message", "tool", "canvas", "sidebar", "markdown", "codeblock", "code", "prompt", "model", "thread", "agent", "session", "input", "bubble", "timeline", "workflow", "card", "avatar", "badge", "dialog", "theme", "provider", "composer", "artifact", "reasoning", "thought", "status", "skill", "terminal", "mention", "attachment", "welcome", "empty", "conversation", "panel", "header", "footer", "command", "view", "window", "widget", "screen", "ui", "tui", "stream", "node", "edge", "graph", "editor", "voice", "audio", "diff"];
const NEGATIVE_NAME = /(^|[-_.])(index|layout|page|route|config|setup|schema|types|api|server|test|spec|stories|util|utils|helper|helpers|hooks|use-|__init__|conftest|setup|constants|env|logger|db|database|auth|middleware|error|errors)(\.|$)/i;
const CSS_NAME_RE = /(^|\/)(globals|global|index|app|main|base|theme|styles|style|tokens|variables|tailwind)\.(css|scss|less)$/i;
const TAILWIND_NAME_RE = /tailwind\.config\.(js|ts|mjs|cjs)$/;
const PKG_JSON_RE = /(^|\/)package\.json$/;
const MAX_DEPTH = 6;

// Curated npm hints for repos whose publishable package name differs from repo name.
const NPM_HINTS = {
  "shadcn-ui/ui": ["shadcn"],
  "CopilotKit/CopilotKit": ["@copilotkit/react-core", "@copilotkit/react-ui"],
  "assistant-ui/assistant-ui": ["@assistant-ui/react", "@assistant-ui/react-markdown"],
  "tldraw/tldraw": ["tldraw", "@tldraw/tldraw"],
  "lobehub/lobehub": ["@lobehub/ui"],
  "langgenius/dify": ["@dify/chat"],
  "vercel/ai": ["ai", "@ai-sdk/react"],
  "xyflow/xyflow": ["@xyflow/react", "@xyflow/svelte"],
  "ant-design/x": ["@ant-design/x"],
  "nluxai/nlux": ["@nlux/react"],
  "livekit/components-js": ["@livekit/components-react"],
  "excalidraw/excalidraw": ["@excalidraw/excalidraw"],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(...x) { console.log("[reuse]", ...x); }
function warn(...x) { console.warn("[reuse]", ...x); }

async function fetchText(url, opts = {}, retries = 1, timeoutMs = 15000) {
  let lastErr;
  const maxNetAttempts = Math.max(1, retries);
  for (let i = 0; i <= maxNetAttempts; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const headers = { "user-agent": "ai-frontend-gallery-reuse-analyzer" };
      if (TOKEN && url.includes("api.github.com")) headers.authorization = `token ${TOKEN}`;
      const res = await fetch(url, { headers, signal: ctrl.signal, ...opts });
      if (res.status === 404) return { status: 404, body: null };
      if (res.status === 403 || res.status === 429) {
        const limit = res.headers.get("x-ratelimit-remaining");
        if (res.status === 403 && limit === "0") return { status: 403, rateLimited: true, body: null };
        if (res.status === 429 && i < retries) { await sleep(2000 * (i + 1)); continue; }
        return { status: res.status, body: null };
      }
      if (!res.ok) return { status: res.status, body: null };
      return { status: res.status, body: await res.text() };
    } catch (e) {
      lastErr = e;
      // 网络层失败（含超时）至少重试一次：调用方常常传 retries=0，
      // 那样一次 CDN 抖动就会被当成「文件不存在」，写出一份空档案
      if (i < maxNetAttempts) { await sleep(800 * (i + 1)); continue; }
    } finally {
      clearTimeout(t);
    }
  }
  return { status: 0, error: lastErr?.message || "fetch failed", body: null };
}

function detectStack(pkgs, paths, repo, extraManifestText = "") {
  const dep = (n) => pkgs.flatMap((p) => [p.deps?.[n], p.dev?.[n], p.peer?.[n]]).find((v) => v);
  const framework = [];
  if (dep("next")) framework.push("Next.js");
  if (dep("nuxt")) framework.push("Nuxt");
  if (dep("@remix-run/react") || dep("remix")) framework.push("Remix");
  if (dep("astro")) framework.push("Astro");
  if (dep("react")) framework.push("React");
  if (dep("react-native") || dep("expo")) framework.push("React Native");
  if (dep("vue")) framework.push("Vue");
  if (dep("svelte")) framework.push("Svelte");
  if (dep("solid-js")) framework.push("Solid");
  if (dep("preact")) framework.push("Preact");
  if (dep("@angular/core")) framework.push("Angular");
  if (dep("lit")) framework.push("Lit");
  if (dep("electron")) framework.push("Electron");
  if (dep("@tauri-apps/api") || dep("@tauri-apps/cli") || paths.some((p) => /(^|\/)tauri\.conf\.json$/i.test(p))) framework.push("Tauri");
  if (dep("vite")) framework.push("Vite");

  const styling = [];
  const tw = dep("tailwindcss") || dep("@tailwindcss/vite") || dep("@tailwindcss/postcss");
  if (tw) styling.push(/^[~^]?4/.test(String(tw)) || dep("@tailwindcss/vite") || dep("@tailwindcss/postcss") ? "Tailwind v4" : "Tailwind v3");
  if (dep("unocss")) styling.push("UnoCSS");
  if (dep("styled-components")) styling.push("styled-components");
  if (dep("@emotion/react")) styling.push("Emotion");
  if (dep("sass") || dep("node-sass")) styling.push("Sass");

  const uiKit = [];
  if (dep("@radix-ui/react-dialog") || dep("radix-ui") || pkgs.some((p) => Object.keys({ ...p.deps, ...p.peer }).some((k) => k.startsWith("@radix-ui/")))) uiKit.push("Radix 原语");
  if (dep("@base-ui-components/react") || dep("@base-ui/react")) uiKit.push("Base UI");
  if (dep("@mui/material")) uiKit.push("MUI");
  if (dep("antd")) uiKit.push("Ant Design");
  if (dep("element-plus")) uiKit.push("Element Plus");
  if (dep("naive-ui")) uiKit.push("Naive UI");
  if (dep("@chakra-ui/react")) uiKit.push("Chakra");
  if (dep("@mantine/core")) uiKit.push("Mantine");
  if (dep("@xyflow/react") || dep("reactflow") || dep("@vue-flow/core")) uiKit.push("XYFlow / ReactFlow");

  // Non-JS / Native / Python fallback detection
  const lowManifest = extraManifestText.toLowerCase();
  if (!framework.length) {
    if (lowManifest.includes("gradio")) framework.push("Gradio");
    if (lowManifest.includes("streamlit")) framework.push("Streamlit");
    if (lowManifest.includes("chainlit")) framework.push("Chainlit");
    if (lowManifest.includes("nicegui")) framework.push("NiceGUI");
    if (lowManifest.includes("reflex")) framework.push("Reflex");
    if (lowManifest.includes("textual")) framework.push("Textual TUI");
    if (lowManifest.includes("fasthtml")) framework.push("FastHTML");
    if (lowManifest.includes("mesop")) framework.push("Mesop");
    if (lowManifest.includes("dash")) framework.push("Dash");
    if (lowManifest.includes("fastapi")) framework.push("FastAPI");
    if (lowManifest.includes("pyqt") || lowManifest.includes("pyside")) framework.push("Qt");
    if (lowManifest.includes("ratatui")) framework.push("Ratatui TUI");
    if (lowManifest.includes("gpui")) framework.push("GPUI");
    if (lowManifest.includes("dioxus")) framework.push("Dioxus");
    if (lowManifest.includes("leptos")) framework.push("Leptos");
    if (lowManifest.includes("egui")) framework.push("egui");
    if (lowManifest.includes("bubbletea")) framework.push("Bubble Tea TUI");
    if (lowManifest.includes("wails")) framework.push("Wails");
    if (paths.some((p) => p === "pubspec.yaml" || p.endsWith("/pubspec.yaml"))) framework.push("Flutter");
    if (paths.some((p) => p.endsWith(".swift"))) framework.push("Swift / SwiftUI");
  }
  if (!framework.length && repo.language && repo.language !== "Unknown") {
    framework.push(repo.language);
  }

  return {
    framework: framework.length ? [...new Set(framework)] : ["未知"],
    styling: styling.length ? styling : [],
    uiKit: uiKit.length ? uiKit : [],
    shadcn: false,
  };
}

function pathDepth(p) { return p.split("/").length; }

function scoreComponent(p) {
  const base = p.split("/").pop().toLowerCase();
  let s = 0;
  if (NEGATIVE_NAME.test(base)) s -= 40;
  for (const k of KEYWORDS) if (base.includes(k)) s += 2;
  const dir = p.toLowerCase();
  if (/components?\//.test(dir)) s += 6;
  if (/(^|\/)(src|app|apps|web|frontend|packages|ui|views|widgets|panels|screens)\//.test(dir)) s += 2;
  if (/\.(tsx|svelte|vue)$/.test(base)) s += 3;
  else if (/\.jsx$/.test(base)) s += 2;
  else if (/\.(swift|dart)$/.test(base)) s += 2;
  else if (/\.(py|rs|go|kt|html)$/.test(base)) s += 1;
  else s -= 2;
  // Slightly prefer shallower, cleaner files
  s -= Math.max(0, pathDepth(p) - 5) * 0.5;
  return s;
}

function extractBalanced(text, key) {
  const idx = text.search(new RegExp(key + "\\s*:\\s*\\{"));
  if (idx === -1) return null;
  let start = text.indexOf("{", idx);
  let depth = 0, end = -1;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) { end = i; break; } }
    if (c === '"' || c === "'" || c === "`") {
      const q = c; i++;
      while (i < text.length && text[i] !== q) { if (text[i] === "\\") i++; i++; }
    }
  }
  return end === -1 ? null : text.slice(start, end + 1);
}

// 去掉 CSS 块注释，但要跳过引号内的内容：data-URI 里可能出现 "/*"
function stripCssComments(text) {
  let out = "", i = 0, quote = "";
  while (i < text.length) {
    const ch = text[i];
    if (quote) {
      out += ch;
      if (ch === "\\") { out += text[i + 1] || ""; i += 2; continue; }
      if (ch === quote) quote = "";
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; out += ch; i++; continue; }
    if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function extractCssVars(cssText) {
  const vars = [];
  const text = stripCssComments(cssText);
  const re = /--[\w-]+\s*:/g;
  let m;
  while ((m = re.exec(text))) {
    const name = m[0].slice(0, -1).trim();
    // 值读到 ; 或 } 为止，但要尊重括号与引号层级：
    // 1) url() 里的 data-URI 自带分号，按分号切会把值截断一半；
    // 2) 块内最后一条声明常常不写结尾分号，老正则会整条丢掉；
    // 3) 尾随的块注释会被粘进值里。
    let i = m.index + m[0].length;
    let depth = 0, quote = "", value = "", rescan = false;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (quote) {
        value += ch;
        if (ch === "\\") { value += text[i + 1] || ""; i++; continue; }
        if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; value += ch; continue; }
      if (ch === "(" || ch === "[" || ch === "{") { depth++; value += ch; continue; }
      if (ch === ")" || ch === "]" || ch === "}") { if (depth === 0) break; depth--; value += ch; continue; }
      if (ch === ";") break;
      // 缺结尾分号时，遇到下一个自定义属性声明就收尾，否则值会把后面整条声明吞进去。
      // 这种情况要留在原位重扫，否则 lastIndex 跳一格正好越过下一条声明的开头，把它弄丢。
      if (ch === "-" && depth === 0 && text[i + 1] === "-" && /^--[\w-]+\s*:/.test(text.slice(i))) { rescan = true; break; }
      value += ch;
    }
    re.lastIndex = rescan ? i : i + 1;
    const v = value.trim();
    if (!v) continue;
    if (v.length > 160) continue; // skip huge data-URI or base64 vars
    if (!vars.some((x) => x.n === name)) vars.push({ n: name, v });
  }
  return vars;
}

function parseTailwindTheme(snippet) {
  const out = {};
  const re = /(['"]?)([\w-]+)\1\s*:\s*(['"][^'"]*['"]|#[0-9a-fA-F]{3,8}|[^,\n}]+)/g;
  let m;
  while ((m = re.exec(snippet))) out[m[2]] = m[3].trim();
  return out;
}

// 跳过检查不能只看 profile.json 在不在：进程中途被 kill 会留下半截文件，
// 它会被放行进增量跳过，却在 rebuildAggregates 里解析失败被静默丢掉，
// 于是这个仓库永久从档案里消失，增量跑永远修不回来（只有 --force 全量才救得回）。
function isReusableProfile(profPath, rid) {
  try {
    const p = JSON.parse(fs.readFileSync(profPath, "utf8"));
    if (!p || typeof p !== "object" || p.error) return false;
    if (rid && !fs.existsSync(path.join(SOURCES_DIR, `${rid}.js`))) return false;
    // analyzedAt 存在表示这是完整跑完一次的产物，可以放心复用
    return Boolean(p.analyzedAt);
  } catch {
    return false;
  }
}

function jsString(obj) {
  return JSON.stringify(obj, null, 0).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029").replace(/<\//g, "<\\/");
}

function rebuildAggregates() {
  const merged = {};
  if (fs.existsSync(REUSE_DIR)) {
    for (const d of fs.readdirSync(REUSE_DIR)) {
      const dirPath = path.join(REUSE_DIR, d);
      if (!fs.statSync(dirPath).isDirectory()) continue;
      const pp = path.join(dirPath, "profile.json");
      if (!fs.existsSync(pp)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(pp, "utf8"));
        if (!parsed.error) {
          delete parsed.componentSources;
          merged[d] = parsed;
        }
      } catch { /* skip corrupt */ }
    }
  }

  const agg = { generatedAt: new Date().toISOString(), total: Object.keys(merged).length, repos: merged };
  fs.writeFileSync(path.join(DATA_DIR, "reuse-profiles.json"), JSON.stringify(agg, null, 2));
  const slim = {};
  for (const [rid, p] of Object.entries(merged)) {
    slim[rid] = { ...p };
    delete slim[rid].componentSources;
  }
  fs.writeFileSync(path.join(DATA_DIR, "reuse-profiles.js"),
    `// Auto-generated by scripts/analyze-reuse.mjs (${new Date().toISOString()})\nwindow.REUSE_PROFILES=${jsString(slim)};\n`);
  return Object.keys(merged).length;
}

async function fetchTreeViaGit(repoFull) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "reuse-tree-"));
  try {
    await execFileAsync("git", [
      "clone", "--depth", "1", "--filter=blob:none", "--no-checkout",
      `https://github.com/${repoFull}.git`, tmpDir,
    ], { timeout: 30000, maxBuffer: 20 * 1024 * 1024 });
    const [{ stdout: treeOut }, { stdout: branchOut }] = await Promise.all([
      execFileAsync("git", ["-C", tmpDir, "ls-tree", "-r", "--name-only", "HEAD"], { timeout: 15000, maxBuffer: 50 * 1024 * 1024 }),
      execFileAsync("git", ["-C", tmpDir, "rev-parse", "--abbrev-ref", "HEAD"], { timeout: 5000 }),
    ]);
    const paths = treeOut.split("\n").map((s) => s.trim()).filter(Boolean);
    const realBranch = branchOut.trim();
    return { paths, branch: realBranch && realBranch !== "HEAD" ? realBranch : null };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function analyzeRepo(repo) {
  let branch = repo.default_branch || "main";
  let paths = null;
  const notes = [];
  let preferRaw = false;

  // 1. Primary: jsDelivr flat file tree (fast, zero GitHub API rate limit)
  const jsdRes = await fetchText(`https://data.jsdelivr.com/v1/packages/gh/${repo.repo}@${encodeURIComponent(branch)}?structure=flat`, {}, 1, 15000);
  if (jsdRes.status === 200 && jsdRes.body) {
    try {
      const j = JSON.parse(jsdRes.body);
      paths = (j.files || []).map((f) => String(f.name || "").replace(/^\//, "")).filter(Boolean);
    } catch { /* fall through */ }
  } else if (jsdRes.status === 403) {
    // Repo > 50MB on jsDelivr; prefer raw.githubusercontent.com for files too
    preferRaw = true;
  }

  // 2. Fallback A: GitHub API (only when GITHUB_TOKEN is available)
  // 注意要判 !paths.length：jsDelivr 返回 200 但 files 为空时 paths 是 []，是 truthy，
  // 老写法 `!paths` 会把两个兜底全跳过，直接抛「空文件树」。
  if ((!paths || !paths.length) && TOKEN) {
    const ghRes = await fetchText(`https://api.github.com/repos/${repo.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, {}, 1, 15000);
    if (ghRes.status === 200 && ghRes.body) {
      try {
        const tree = JSON.parse(ghRes.body);
        if (tree.truncated) notes.push("仓库文件树过大被 GitHub 截断，组件清单可能不完整");
        paths = (tree.tree || []).filter((t) => t.type === "blob").map((t) => t.path);
      } catch { /* fall through */ }
    }
  }

  // 3. Fallback B: Treeless shallow git clone (handles >50MB repos & branch renames, zero API quota)
  if (!paths || !paths.length) {
    try {
      const gitTree = await fetchTreeViaGit(repo.repo);
      if (gitTree.paths.length) {
        paths = gitTree.paths;
        if (gitTree.branch) branch = gitTree.branch;
        preferRaw = true;
      }
    } catch (e) {
      throw new Error(`文件树获取失败 (jsDelivr HTTP ${jsdRes.status}; git: ${e.message.split("\n")[0]})`);
    }
  }

  if (!paths || !paths.length) throw new Error(`空文件树 (jsDelivr HTTP ${jsdRes.status})`);
  const res = await analyzeWithPaths(repo, branch, paths, notes, preferRaw);
  // If jsDelivr served a stale cached tree where files moved on HEAD (0 components fetched), retry with fresh git tree + raw
  if (jsdRes.status === 200 && res.components.length === 0) {
    try {
      const gitTree = await fetchTreeViaGit(repo.repo);
      if (gitTree.paths.length) {
        const freshBranch = gitTree.branch || branch;
        const freshRes = await analyzeWithPaths(repo, freshBranch, gitTree.paths, [], true);
        if (freshRes.components.length > 0 || freshRes.tokens.cssVars.length > res.tokens.cssVars.length) {
          return freshRes;
        }
      }
    } catch { /* keep original res */ }
  }
  return res;
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function analyzeWithPaths(repo, branch, paths, notes, preferRaw = false) {
  // ---- package.json collection (root + likely app/package dirs, shallow)
  const pkgPaths = paths
    .filter((p) => PKG_JSON_RE.test(p) && !EXCLUDE_RE.test(p) && pathDepth(p) <= MAX_DEPTH)
    .sort((a, b) => pathDepth(a) - pathDepth(b))
    .slice(0, 6);

  const pkgResults = await mapLimit(pkgPaths, 4, async (pp) => {
    const r = await fetchFile(repo.repo, branch, pp, preferRaw);
    if (r.status !== 200 || !r.body) return null;
    try {
      const j = JSON.parse(r.body);
      return { path: pp, name: j.name || "", private: !!j.private, deps: j.dependencies || {}, dev: j.devDependencies || {}, peer: j.peerDependencies || {} };
    } catch { return null; }
  });
  const pkgs = pkgResults.filter(Boolean);

  // If no JS package.json, peek at pyproject.toml / requirements.txt / Cargo.toml / go.mod for stack detection
  let extraManifestText = "";
  if (!pkgs.length) {
    // 按文件名匹配而不是全路径锚定，否则 server/requirements.txt 这类子目录清单会被漏检
    const altManifest = paths.find((p) => /(^|\/)(pyproject\.toml|requirements\.txt|Cargo\.toml|go\.mod)$/i.test(p));
    if (altManifest) {
      const r = await fetchFile(repo.repo, branch, altManifest, preferRaw);
      if (r.status === 200 && r.body) extraManifestText = r.body.slice(0, 12000);
    }
  }

  const stack = detectStack(pkgs, paths, repo, extraManifestText);
  const shadcnCfg = paths.some((p) => /(^|\/)components\.json$/.test(p) && !EXCLUDE_RE.test(p));
  stack.shadcn = shadcnCfg;

  // ---- npm packages (curated hints + publishable names), verified against registry
  const INTERNAL_NAME_RE = /(-internal|-private|-proxy|-shared|-utils|-helpers|-config|-eslint|-tsconfig|-demo|-example|-template|-test|-e2e)(-|$)/i;
  const GENERIC_PKG_RE = /^(web|app|frontend|client|www|docs|site|chat|ui|server|agent|demo|example|core|cli|bot|ai|studio|portal|dashboard|desktop|mobile|extension|plugin|theme|api|sdk|common|shared|types|utils|workspace|monorepo|root)$/i;
  const hintSet = new Set(NPM_HINTS[repo.repo] || []);
  const npmNames = new Set(hintSet);
  for (const p of pkgs) {
    if (p.private) continue;
    const looksPublishable = p.name && !INTERNAL_NAME_RE.test(p.name) && !GENERIC_PKG_RE.test(p.name) && (
      p.deps?.react || p.dev?.react || p.peer?.react ||
      p.deps?.vue || p.peer?.vue ||
      p.deps?.svelte || p.peer?.svelte ||
      /(^|\/)packages?\//.test(p.path) ||
      p.path.split("/").length <= 2
    );
    if (looksPublishable) npmNames.add(p.name);
  }

  const repoLower = repo.repo.toLowerCase();
  const ownerLower = (repo.owner || repo.repo.split("/")[0] || "").toLowerCase();
  // 取 4 个就只验 4 个：以前取 5 个全验完再 slice(0,4)，等于白验一个又把结果丢掉
  const npmCandidates = [...npmNames].slice(0, 4);
  const npmFetched = await mapLimit(npmCandidates, 3, async (name) => {
    const registryName = name.replace(/\//g, "%2F");
    const r = await fetchText(`https://registry.npmjs.org/${registryName}`, {}, 0, 10000);
    if (r.status !== 200 || !r.body) return null;
    try {
      const j = JSON.parse(r.body);
      const latest = j["dist-tags"]?.latest;
      if (!latest) return null;
      // Ownership check for non-curated names to prevent false-positive collisions on npm
      if (!hintSet.has(name)) {
        const metaStr = [
          typeof j.repository === "string" ? j.repository : j.repository?.url,
          j.homepage,
          typeof j.bugs === "string" ? j.bugs : j.bugs?.url,
        ].filter(Boolean).join(" ").toLowerCase();
        const scopedToOwner = name.toLowerCase().startsWith(`@${ownerLower}/`);
        if (!metaStr.includes(repoLower) && !scopedToOwner) return null;
      }
      return { name, latest, install: `npm i ${name}` };
    } catch { return null; }
  });
  const npmPackages = npmFetched.filter(Boolean);

  // ---- design tokens: CSS variables + tailwind theme snippet
  const cssPaths = paths
    .filter((p) => CSS_NAME_RE.test(p) && !EXCLUDE_RE.test(p) && pathDepth(p) <= MAX_DEPTH)
    .sort((a, b) => pathDepth(a) - pathDepth(b))
    .slice(0, MAX_CSS_FILES);
  const cssBodies = await mapLimit(cssPaths, 3, async (cp) => {
    const r = await fetchFile(repo.repo, branch, cp, preferRaw);
    return r.status === 200 && r.body ? r.body : null;
  });
  const cssVars = [];
  for (const body of cssBodies.filter(Boolean)) {
    for (const v of extractCssVars(body)) if (!cssVars.some((x) => x.n === v.n)) cssVars.push(v);
  }
  const semantic = new Set(["background", "foreground", "primary", "secondary", "muted", "accent", "destructive", "border", "input", "ring", "radius", "card", "popover", "font", "sidebar", "chart"]);
  const ranked = [
    ...cssVars.filter((v) => semantic.has(v.n.replace(/^--/, "").split("-")[0])),
    ...cssVars.filter((v) => !semantic.has(v.n.replace(/^--/, "").split("-")[0])),
  ].slice(0, 48);
  const cssBlock = ranked.map((v) => `${v.n}: ${v.v};`).join("\n");

  let tailwindTheme = "";
  let twColors = {};
  let twRadius = {};
  const twPath = paths.find((p) => TAILWIND_NAME_RE.test(p) && !EXCLUDE_RE.test(p) && pathDepth(p) <= 4);
  if (twPath) {
    const r = await fetchFile(repo.repo, branch, twPath, preferRaw);
    if (r.status === 200 && r.body) {
      const colorsSnippet = extractBalanced(r.body, "colors");
      const radiusSnippet = extractBalanced(r.body, "borderRadius");
      if (colorsSnippet) twColors = parseTailwindTheme(colorsSnippet);
      if (radiusSnippet) twRadius = parseTailwindTheme(radiusSnippet);
      if (colorsSnippet || radiusSnippet) {
        tailwindTheme = [colorsSnippet ? `colors: ${colorsSnippet}` : "", radiusSnippet ? `borderRadius: ${radiusSnippet}` : ""]
          .filter(Boolean).join("\n");
      }
    }
  }

  // ---- key components (3-tier candidate discovery: components/ -> UI templates -> native/Python UI files)
  let compCandidates = paths
    .filter((p) => COMP_EXT.has(path.extname(p).toLowerCase()) && !EXCLUDE_RE.test(p) && pathDepth(p) <= 8 && /components?\//i.test(p))
    .map((p) => ({ p, s: scoreComponent(p) }))
    .sort((a, b) => b.s - a.s);

  if (compCandidates.length < MAX_COMPONENTS) {
    const seenPath = new Set(compCandidates.map((c) => c.p));
    const tier2 = paths
      .filter((p) => !seenPath.has(p) && UI_TEMPLATE_EXT.has(path.extname(p).toLowerCase()) && !EXCLUDE_RE.test(p) && pathDepth(p) <= 8)
      .map((p) => ({ p, s: scoreComponent(p) }))
      .sort((a, b) => b.s - a.s);
    compCandidates = [...compCandidates, ...tier2];
  }

  if (compCandidates.length < 3) {
    const seenPath = new Set(compCandidates.map((c) => c.p));
    const tier3 = paths
      .filter((p) => !seenPath.has(p) && NATIVE_UI_EXT.has(path.extname(p).toLowerCase()) && !EXCLUDE_RE.test(p) && pathDepth(p) <= 7)
      .map((p) => ({ p, s: scoreComponent(p) }))
      .sort((a, b) => b.s - a.s);
    compCandidates = [...compCandidates, ...tier3];
  }

  // Deduplicate by basename before fetching
  const selectedPaths = [];
  const seenBase = new Set();
  for (const { p } of compCandidates) {
    if (selectedPaths.length >= MAX_COMPONENTS + 4) break;
    const base = p.split("/").pop();
    const key = base.toLowerCase();
    if (seenBase.has(key)) continue;
    seenBase.add(key);
    selectedPaths.push({ p, base });
  }

  const fetchedComps = await mapLimit(selectedPaths, 4, async ({ p, base }) => {
    const r = await fetchFile(repo.repo, branch, p, preferRaw);
    if (r.status !== 200 || !r.body) return null;
    let src = r.body;
    let truncated = false;
    if (src.length > MAX_COMP_SIZE) { src = src.slice(0, MAX_COMP_SIZE); truncated = true; }
    const lines = src.split("\n").length;
    if (lines < 4) return null;
    return { relPath: p, basename: base, lines, size: src.length, truncated, src };
  });
  const components = fetchedComps.filter(Boolean).slice(0, MAX_COMPONENTS);

  return {
    repo: repo.repo,
    id: repo.id,
    analyzedAt: new Date().toISOString(),
    license: repo.license || "未知",
    branch,
    framework: stack.framework,
    styling: stack.styling,
    uiKit: stack.uiKit,
    shadcn: stack.shadcn,
    npmPackages,
    tokens: { cssVars: ranked, cssBlock, tailwindTheme, twColors, twRadius },
    components: components.map((c) => ({ relPath: c.relPath, basename: c.basename, lines: c.lines, size: c.size, truncated: c.truncated })),
    componentSources: components.map(({ src, relPath, basename, lines, truncated }) => ({ relPath, basename, lines, truncated, src })),
    notes,
  };
}

function rawUrl(repo, branch, p) {
  return `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch)}/${p.split("/").map(encodeURIComponent).join("/")}`;
}

async function fetchFile(repo, branch, p, preferRaw = false) {
  const enc = p.split("/").map(encodeURIComponent).join("/");
  const candidates = preferRaw
    ? [
        () => rawUrl(repo, branch, p),
        () => `https://fastly.jsdelivr.net/gh/${repo}@${encodeURIComponent(branch)}/${enc}`,
        () => `https://gcore.jsdelivr.net/gh/${repo}@${encodeURIComponent(branch)}/${enc}`,
      ]
    : [
        () => `https://fastly.jsdelivr.net/gh/${repo}@${encodeURIComponent(branch)}/${enc}`,
        () => rawUrl(repo, branch, p),
        () => `https://gcore.jsdelivr.net/gh/${repo}@${encodeURIComponent(branch)}/${enc}`,
      ];
  for (const make of candidates) {
    const r = await fetchText(make(), {}, 0, 12000);
    if (r.status === 200 && r.body != null) return r;
  }
  return { status: 404, body: null };
}

async function main() {
  const repos = JSON.parse(fs.readFileSync(REPOS_PATH, "utf8"));
  const targets = IDS_OVERRIDE
    ? repos.filter((r) => IDS_OVERRIDE.has(r.id))
    : repos.filter((r) => r.reuse === true);
  if (!targets.length) { warn("没有目标仓库。请加 --ids 或先在 repos.json 里给仓库标 \"reuse\": true"); process.exit(1); }

  fs.mkdirSync(REUSE_DIR, { recursive: true });
  fs.mkdirSync(SOURCES_DIR, { recursive: true });

  const todo = [];
  let skipped = 0;
  let requeued = 0;
  for (const repo of targets) {
    const profPath = path.join(REUSE_DIR, repo.id, "profile.json");
    if (!FORCE && isReusableProfile(profPath, repo.id)) { skipped++; continue; }
    if (!FORCE && fs.existsSync(profPath)) requeued++;
    todo.push(repo);
  }
  if (requeued) warn(`发现 ${requeued} 个损坏或未完成的 profile.json，已重新排队分析`);
  log(`目标 ${targets.length} 个仓库（已有 ${skipped} 个跳过，待分析 ${todo.length} 个，并发 ${CONCURRENCY}）`);

  let doneCount = 0;
  const failures = [];

  await mapLimit(todo, CONCURRENCY, async (repo) => {
    const rid = repo.id;
    try {
      const profile = await analyzeRepo(repo);
      const { componentSources, ...profileMeta } = profile;
      fs.mkdirSync(path.join(REUSE_DIR, rid), { recursive: true });
      fs.writeFileSync(path.join(REUSE_DIR, rid, "profile.json"), JSON.stringify(profileMeta, null, 2));
      const srcObj = Object.fromEntries(componentSources.map((c) => [c.relPath, c.src]));
      fs.writeFileSync(path.join(SOURCES_DIR, `${rid}.js`),
        `// Auto-generated by scripts/analyze-reuse.mjs — sources for ${rid}\nwindow.REUSE_SOURCES=window.REUSE_SOURCES||{};window.REUSE_SOURCES[${jsString(rid)}]=${jsString(srcObj)};\n`);
      doneCount++;
      log(`[${skipped + doneCount}/${targets.length}] ✓ ${rid} → ${profile.framework.join("/")} | ${profile.npmPackages.length} npm | ${profile.tokens.cssVars.length} vars | ${componentSources.length} files`);
      if (!componentSources.length && !profile.tokens.cssVars.length && !profile.npmPackages.length) {
        warn(`      ↑ ${rid} 三项全空（组件/变量/包）。若不是仓库本身就没有前端代码，多半是取文件时网络失败被当成了 404，可用 --ids ${rid} --force 单独重跑`);
      }
      if (doneCount % 30 === 0) rebuildAggregates();
    } catch (e) {
      doneCount++;
      failures.push({ id: rid, repo: repo.repo, error: e.message });
      warn(`[${skipped + doneCount}/${targets.length}] ✗ ${rid}: ${e.message}`);
    }
  });

  const totalSaved = rebuildAggregates();
  log(`完成！成功入库累计 ${totalSaved}/${targets.length} 个档案 → data/reuse-profiles.json / .js`);
  if (failures.length) {
    warn(`本次有 ${failures.length} 个仓库失败：`);
    for (const f of failures) warn(`  - ${f.id} (${f.repo}): ${f.error}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

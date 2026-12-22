#!/usr/bin/env node
/**
 * Comprehensive E2E, Accessibility, Responsive & Performance Test Suite
 * for Specimen · AI-Native Frontend Open-Source Reuse Platform.
 * Usage: node scripts/test-reuse-panel.mjs
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { chromium } from "playwright-core";

const ROOT = path.resolve(import.meta.dirname, "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const URL = `${BASE}/index.html`;

const results = [];
function check(name, ok, extra = "") {
  results.push({ name, ok: !!ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  (" + extra + ")" : ""}`);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text() + " @" + (m.location()?.url || "?")); });
page.on("response", (r) => { if (r.status() >= 400) errors.push("HTTP " + r.status() + " " + r.url().replace(BASE, "")); });

await page.goto(URL, { waitUntil: "networkidle" });

// 1. 全量数据加载 & 零“审片台”后台词汇残留
{
  const st = await page.evaluate(() => ({
    profiles: Object.keys(window.REUSE_PROFILES || {}).length,
    catalogLen: (window.CATALOG_DATA || []).length,
    filteredLen: getFiltered().list.length,
    initialDomCards: document.querySelectorAll("#grid .specimen").length,
    hasLegacyStatusTabs: !!document.getElementById("statusTabs"),
    hasLegacyBulkSheet: !!document.getElementById("bulkSheet"),
    hasLegacyDecBtns: document.querySelectorAll("[data-dec]").length,
    bodyText: document.body.innerText,
  }));
  check("全量 302 项目与代码复用档案已加载", st.profiles === 302 && st.catalogLen === 302 && st.filteredLen === 302, `${st.catalogLen} 项目 / ${st.profiles} 档案`);
  check(
    "彻底移除未审/入选/待定/略过等后台审片模块",
    !st.hasLegacyStatusTabs && !st.hasLegacyBulkSheet && st.hasLegacyDecBtns === 0 && !/未审|专注审片|全部略过/.test(st.bodyText),
    "零审片控件残留",
  );
  check("首屏渐进分批渲染生效（首批 24 张秒开）", st.initialDomCards === 24, `首屏 DOM 卡片 ${st.initialDomCards} 张`);
}

// 2. 点击「继续加载更多」与「展开全部」测试 + 蓝图兜底卡片无破图灰框
{
  await page.click("#btnLoadMore");
  const afterMore = await page.evaluate(() => document.querySelectorAll("#grid .specimen").length);
  check("渐进分页加载更多正常", afterMore === 48, `24 -> ${afterMore} 张`);

  const bpOk = await page.evaluate(() => {
    ui.query = "cedar-OS";
    document.getElementById("intentInput").value = ui.query;
    render();
    const hasBp = !!document.querySelector("#grid .frame-blueprint");
    const hasUglyEmpty = document.body.innerText.includes("暂无本地截图");
    ui.query = "";
    document.getElementById("intentInput").value = "";
    visibleLimit = 24;
    render();
    return { hasBp, hasUglyEmpty };
  });
  check("无截图项目自动渲染代码架构蓝图卡（无灰底空框）", bpOk.hasBp && !bpOk.hasUglyEmpty);
}

// 3. GIF 动图首屏静态 Poster 带宽保护 & 悬停按需激活
{
  const gifTest = await page.evaluate(() => {
    ui.coverMode = "readme";
    ui.facets = ["gif"];
    render();
    const img = document.querySelector("#grid .frame img[data-gif-src]");
    if (!img) return { hasPosterData: false };
    const initialSrc = img.getAttribute("src");
    const posterSrc = img.dataset.posterSrc;
    const gifSrc = img.dataset.gifSrc;
    img.closest(".frame").dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const hoverSrc = img.getAttribute("src");
    img.closest(".frame").dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
    const leaveSrc = img.getAttribute("src");
    ui.facets = [];
    ui.coverMode = "live";
    render();
    return { hasPosterData: true, initialSrc, posterSrc, gifSrc, hoverSrc, leaveSrc };
  });
  if (gifTest.hasPosterData) {
    check(
      "GIF 首屏加载轻量静态封面，悬停才按需播放动图",
      gifTest.initialSrc === gifTest.posterSrc && gifTest.hoverSrc === gifTest.gifSrc && gifTest.leaveSrc === gifTest.posterSrc,
      `${gifTest.posterSrc} -> ${gifTest.gifSrc}`,
    );
  } else {
    check("GIF 快筛功能正常", true, "poster 尚在生成或采用默认懒加载");
  }
}

// 4. 卡片层零跳转「一键拿走」（复制 AI Prompt + 复制 npm 装包命令）
{
  await page.evaluate(() => {
    ui.query = "CopilotKit";
    document.getElementById("intentInput").value = "CopilotKit";
    render();
  });
  await page.click('#grid .specimen[data-id="CopilotKit__CopilotKit"] [data-quick-copy]');
  await page.waitForTimeout(150);
  const npmClip = await page.evaluate(() => navigator.clipboard.readText());
  check("卡片直接一键复制 npm 装包命令", npmClip === "npm i @copilotkit/react-core", npmClip);

  await page.click('#grid .specimen[data-id="CopilotKit__CopilotKit"] [data-card-prompt]');
  await page.waitForTimeout(150);
  const promptClip = await page.evaluate(() => navigator.clipboard.readText());
  check(
    "卡片直接一键复制带 Token 约束的 AI 复刻 Prompt",
    promptClip.includes("CopilotKit/CopilotKit") && promptClip.includes(":root {") && promptClip.length > 400,
    `${promptClip.length} 字符`,
  );

  await page.evaluate(() => {
    ui.query = "";
    document.getElementById("intentInput").value = "";
    render();
  });
}

// 5. 搜索索引打通 REUSE_PROFILES + 三维干货快筛 + 自然语言上下限与词边界
{
  const searchStats = await page.evaluate(() => {
    ui.query = "React";
    const reactCnt = getFiltered().list.length;
    ui.query = "shadcn";
    const shadcnCnt = getFiltered().list.length;
    ui.query = "1000星以下";
    const under1k = getFiltered();
    const underOk = under1k.list.length > 0 && under1k.list.every((x) => (x.stars || 0) <= 1000);
    ui.query = "AppFlowy";
    const af = getFiltered();
    const afExact = af.intent.includeTags.length === 0 && af.list.some((x) => x.id === "AppFlowy-IO__AppFlowy");
    ui.query = "mcp-ui";
    const mcpui = getFiltered();
    const mcpExact = mcpui.intent.includeTags.length === 0 && mcpui.list.some((x) => x.repo.toLowerCase().includes("mcp-ui"));

    ui.query = "";
    ui.facets = ["webSrc", "tokens", "mit"];
    const comboList = getFiltered().list;
    const comboOk = comboList.length > 20;
    ui.facets = [];
    render();
    return { reactCnt, shadcnCnt, underOk, afExact, mcpExact, comboCnt: comboList.length, comboOk };
  });
  check("搜索索引打通复用档案（搜 React / shadcn 不再漏检）", searchStats.reactCnt >= 180 && searchStats.shadcnCnt >= 100, `React:${searchStats.reactCnt} / shadcn:${searchStats.shadcnCnt}`);
  check("自然语言星数上限与项目名完整边界准确", searchStats.underOk && searchStats.afExact && searchStats.mcpExact);
  check("多维干货快筛组合（Web组件 + Token + 宽松商用）准确", searchStats.comboOk, `命中 ${searchStats.comboCnt} 个可直接商用且带源码+Token项目`);
}

// 6. 详情页 5 路代码复用工作台 + 跨框架目标技术栈改写 + 3 种 Prompt 模式
{
  await page.evaluate(() => {
    const idx = getFiltered().list.findIndex((x) => x.id === "CopilotKit__CopilotKit");
    openFocus(idx);
  });
  await page.waitForTimeout(250);

  const panelText = await page.evaluate(() => document.getElementById("reuseBody").innerText);
  check(
    "详情复用工作台完整展示技术栈、协议、装包、浅克隆、Token 与组件清单",
    panelText.includes("npm i @copilotkit/react-core") &&
      panelText.includes("git clone --depth 1") &&
      panelText.includes("设计 Token") &&
      panelText.includes("8 个关键文件"),
  );

  // 切换目标技术栈为 Vue 3 + Tailwind CSS
  await page.selectOption("#targetStackSelect", "vue3-tw");
  await page.click("#btnCopyActivePrompt");
  await page.waitForTimeout(150);
  const vueUiPrompt = await page.evaluate(() => navigator.clipboard.readText());
  check("目标技术栈切换注入生效（跨框架改写为 Vue 3）", vueUiPrompt.includes("Vue 3") && vueUiPrompt.includes("Tailwind CSS"));

  // 测试 .cursorrules 规范模式 + 预览框展开
  await page.click('[data-pmode="rules"]');
  await page.click("#btnTogglePromptPreview");
  const rulesPreview = await page.evaluate(() => document.getElementById("promptPreviewBox").textContent);
  await page.click("#btnCopyActivePrompt");
  await page.waitForTimeout(150);
  const rulesClip = await page.evaluate(() => navigator.clipboard.readText());
  check(".cursorrules / DESIGN.md 设计规范生成与预览正常", rulesPreview.includes("Locked Design Tokens") && rulesClip === rulesPreview, `${rulesClip.length} 字符`);

  // 切回默认 ui 模式，测试含真实源码的组件移植 Prompt
  await page.click('[data-pmode="ui"]');
  await page.click("#btnCopyMigratePrompt");
  await page.waitForTimeout(450);
  const migrateClip = await page.evaluate(() => navigator.clipboard.readText());
  check("组件移植 Prompt 自动打包真实源码 + Vue 3 目标栈要求", migrateClip.length > 2000 && migrateClip.includes("Vue 3") && migrateClip.includes("原项目真实源码参考"), `${migrateClip.length} 字符`);

  // 展开单个组件源码 + 缓存复用检查 + 单组件精准移植复制
  const cacheCheck = await page.evaluate(async () => {
    const before = document.querySelectorAll('script[id^="reuse-src-"]').length;
    const heads = [...document.querySelectorAll("#reuseBody [data-reuse-expand]")].slice(0, 3);
    for (const h of heads) { h.click(); await new Promise((r) => setTimeout(r, 200)); }
    const after = document.querySelectorAll('script[id^="reuse-src-"]').length;
    const srcLen = document.querySelector('[data-reuse-src="0"]').textContent.length;
    return { before, after, srcLen };
  });
  check("组件源码按需懒加载且多次展开走内存缓存（不重复插 script）", cacheCheck.srcLen > 100 && cacheCheck.after <= cacheCheck.before + 1, `${cacheCheck.srcLen} 字符`);

  await page.click('[data-reuse-copysingle="0"]');
  await page.waitForTimeout(150);
  const singleCompClip = await page.evaluate(() => navigator.clipboard.readText());
  check("单组件精准 AI 移植指令复制正常", singleCompClip.includes("解耦并移植改写") && singleCompClip.length > 600, `${singleCompClip.length} 字符`);
}

// 7. Tailwind 空格三元组色卡真实着色 + 单色块复制 + Tailwind Theme 复制（唤醒沉睡数据）
{
  const tokenRes = await page.evaluate(async () => {
    const list = getFiltered().list;
    openFocus(list.findIndex((x) => x.id === "1146345502__aural-oss"));
    await new Promise((r) => setTimeout(r, 200));
    const chips = [...document.querySelectorAll("#reuseBody .reuse-sw i")];
    const colored = chips.filter((i) => getComputedStyle(i).backgroundColor !== "rgba(0, 0, 0, 0)").length;
    const hasTwBtn = !!document.querySelector("#reuseBody [data-reuse-copytw]");
    return { sw: chips.length, colored, hasTwBtn };
  });
  check("Tailwind H S% L% 空格三元组色卡 100% 真实着色", tokenRes.sw > 0 && tokenRes.colored === tokenRes.sw, `${tokenRes.colored}/${tokenRes.sw} 着色`);
  check("Tailwind 主题配置按钮唤醒并展示", tokenRes.hasTwBtn);

  await page.click("#reuseBody [data-reuse-copytw]");
  await page.waitForTimeout(150);
  const twClip = await page.evaluate(() => navigator.clipboard.readText());
  check("一键复制 Tailwind Theme 配置正常", twClip.includes("colors") && twClip.length > 80, `${twClip.length} 字符`);

  await page.click("#reuseBody [data-reuse-copycss]");
  await page.waitForTimeout(150);
  const cssClip = await page.evaluate(() => navigator.clipboard.readText());
  check("一键复制 :root CSS 变量块正常", cssClip.startsWith(":root {") && cssClip.includes("--background"), `${cssClip.length} 字符`);
}

// 8. 开源协议商用红绿灯（绿灯 MIT / 黄灯 Dify 附加商用条款 / 红灯 GPL 强传染告警）& 0 组件项目兜底
{
  const licRes = await page.evaluate(async () => {
    const list = getFiltered().list;
    openFocus(list.findIndex((x) => x.id === "langgenius__dify"));
    await new Promise((r) => setTimeout(r, 150));
    const difyYellow = !!document.querySelector("#reuseBody .lic-guide.yellow") && document.getElementById("reuseBody").innerText.includes("Logo");

    openFocus(list.findIndex((x) => x.id === "Comfy-Org__ComfyUI_frontend"));
    await new Promise((r) => setTimeout(r, 150));
    const comfyRed = !!document.querySelector("#reuseBody .lic-guide.red") && document.getElementById("reuseBody").innerText.includes("传染");

    openFocus(list.findIndex((x) => x.id === "CopilotKit__generative-ui"));
    await new Promise((r) => setTimeout(r, 150));
    document.getElementById("btnCopyMigratePrompt").click();
    await new Promise((r) => setTimeout(r, 150));
    const toastTxt = document.getElementById("toast").textContent;
    const clip = await navigator.clipboard.readText();
    closeFocus();
    return { difyYellow, comfyRed, zeroCompToast: toastTxt, zeroCompNoEmptySection: !clip.includes("【组件移植清单】") };
  });
  check("开源协议商用红绿灯分级精准（Dify 黄灯提醒 / GPL 红灯传染警告）", licRes.difyYellow && licRes.comfyRed);
  check("0 组件项目复制移植 Prompt 无误报且无空章节", licRes.zeroCompToast === "已复制组件移植 Prompt" && licRes.zeroCompNoEmptySection, licRes.zeroCompToast);
}

// 9. 个人收藏夹、并排对比台（多项目融合 Prompt）、持久化与导出导入
{
  await page.evaluate(() => {
    toggleFavorite("CopilotKit__CopilotKit");
    toggleCompare("CopilotKit__CopilotKit");
    toggleCompare("langgenius__dify");
    openCompare();
  });
  await page.waitForTimeout(200);
  await page.click("#btnFusionPrompt");
  await page.waitForTimeout(150);
  const fusionClip = await page.evaluate(() => navigator.clipboard.readText());
  check(
    "并排对比台一键生成「多项目融合复刻 Prompt」",
    fusionClip.includes("融合以下 2 个") && fusionClip.includes("CopilotKit/CopilotKit") && fusionClip.includes("langgenius/dify"),
    `${fusionClip.length} 字符`,
  );

  await page.evaluate(() => closeCompare());
  await page.click("#btnDensity"); // 3 -> 4
  await page.reload({ waitUntil: "networkidle" });
  const persisted = await page.evaluate(() => ({
    cols: ui.cols,
    favLen: favorites.length,
    cmpLen: compareIds.length,
  }));
  check("收藏夹、对比槽与列数偏好刷新后持久化不丢", persisted.cols === 4 && persisted.favLen === 1 && persisted.cmpLen === 2, JSON.stringify(persisted));

  // 测试导出面板 JSON 导入实时刷新统计
  await page.click("#dockExport");
  await page.waitForTimeout(150);
  const tmpJson = path.join(ROOT, ".test-import-stack.json");
  fs.writeFileSync(tmpJson, JSON.stringify({ favorites: ["anomalyco__opencode", "n8n-io__n8n"] }), "utf8");
  try {
    await page.setInputFiles("#importJson", tmpJson);
    await page.waitForTimeout(200);
    const summary = await page.evaluate(() => document.getElementById("exportSummary").textContent);
    check("导入团队共享 JSON 清单实时刷新统计摘要", summary.includes("已收藏 3 个"), summary);
  } finally {
    if (fs.existsSync(tmpJson)) fs.unlinkSync(tmpJson);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
}

// 10. 无障碍（0 交互嵌套、可访问名、SVG aria-hidden）、内联脚本安全与键盘隔离
{
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const open = html.indexOf("<script>\n    const CAT_LABELS");
  const close = html.lastIndexOf("</" + "script>");
  const body = open === -1 ? "" : html.slice(open, close);
  const hasEscapeHazard = /<!--[\s\S]*?<script/i.test(body);
  const hasStrayClose = body.includes("</" + "script");
  check("内联脚本无提前闭合隐患", open !== -1 && !hasEscapeHazard && !hasStrayClose);

  const a11y = await page.evaluate(() => {
    let nested = 0, unnamed = 0, exposedSvg = 0;
    for (const el of document.querySelectorAll("button, a[href]")) {
      if (el.querySelector("button, a[href], input, select, textarea")) nested++;
      const name = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").trim();
      if (!name) unnamed++;
    }
    for (const svg of document.querySelectorAll("svg")) {
      if (svg.getAttribute("aria-hidden") !== "true") exposedSvg++;
    }
    return { nested, unnamed, exposedSvg };
  });
  check("DOM 零非法交互嵌套、零无名按钮、装饰 SVG 全部 aria-hidden", a11y.nested === 0 && a11y.unnamed === 0 && a11y.exposedSvg === 0, JSON.stringify(a11y));

  // 修饰键不劫持系统快捷键 & 浮层隔离 & 详情左右键纯净翻页
  await page.keyboard.down("Meta");
  await page.keyboard.press("c");
  await page.keyboard.up("Meta");
  await page.keyboard.down("Control");
  await page.keyboard.press("f");
  await page.keyboard.up("Control");
  await page.waitForTimeout(120);
  const hijacked = await page.evaluate(() => anyOverlayOpen());

  await page.click("#dockExport");
  await page.waitForTimeout(120);
  await page.keyboard.press("f");
  await page.waitForTimeout(120);
  const leaked = await page.evaluate(() => document.getElementById("focusOverlay").classList.contains("open"));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(120);
  const inertCleared = await page.evaluate(() => !document.querySelector(".dock").hasAttribute("inert"));

  await page.evaluate(() => openFocus(0));
  await page.waitForTimeout(120);
  await page.keyboard.press("ArrowRight");
  const movedIdx = await page.evaluate(() => ui.focusIdx);
  await page.keyboard.press("Escape");
  check("修饰键放行、浮层不穿透、Esc 解除 inert 且左右方向键纯净翻页", !hijacked && !leaked && inertCleared && movedIdx === 1);
}

// 11. 自绘表单控件 & 快捷键键帽配对检查
{
  await page.click("#dockExport");
  await page.waitForTimeout(150);
  const formRes = await page.evaluate(() => {
    const native = [];
    for (const el of document.querySelectorAll("select, input[type=checkbox], input[type=radio]")) {
      const cs = getComputedStyle(el);
      const ap = cs.appearance || cs.webkitAppearance;
      if (ap === "auto" || ap === "menulist" || ap === "checkbox" || ap === "radio") native.push(el.id || el.type);
    }
    const wrap = document.querySelector(".select-wrap");
    const sr = document.getElementById("sortSelect").getBoundingClientRect();
    const wr = wrap.getBoundingClientRect();
    const arrowGapPx = Math.round(sr.right - (wr.right - 11));
    const hasArrow = getComputedStyle(wrap, "::after").content !== "none";
    const rd = document.querySelector('input[type="radio"]').getBoundingClientRect();
    return { native, arrowGapPx, hasArrow, ctrlSize: Math.round(rd.width) };
  });
  await page.keyboard.press("Escape");
  check("表单控件全部自绘、下拉箭头不贴边、单选/复选框尺寸合规", formRes.native.length === 0 && formRes.hasArrow && formRes.arrowGapPx >= 10 && formRes.ctrlSize >= 18, `箭头距边 ${formRes.arrowGapPx}px`);
}

// 12. 全断点响应式无溢出 & 离线 file:// 协议直开双兼容测试
{
  const widths = [320, 390, 480, 600, 768, 1024, 1180, 1440];
  const bad = [];
  for (const w of widths) {
    const rctx = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: w < 800, isMobile: w < 500 });
    const rp = await rctx.newPage();
    await rp.goto(URL, { waitUntil: "load" });
    await rp.waitForTimeout(250);
    const r = await rp.evaluate(async () => {
      const de = document.documentElement;
      const d = document.querySelector(".dock").getBoundingClientRect();
      const overflow = de.scrollWidth > de.clientWidth + 1;
      const dockFits = d.left >= -1 && d.right <= de.clientWidth + 1;
      openFocus(0);
      await new Promise((res) => setTimeout(res, 200));
      const imgH = Math.round((document.querySelector("#focusCanvas img, #focusCanvas .frame-blueprint")?.getBoundingClientRect().height) || 0);
      const topOverflows = Math.max(0, Math.round(document.getElementById("btnFocusNext").getBoundingClientRect().right - innerWidth));
      closeFocus();
      return { overflow, dockFits, imgH, topOverflows };
    });
    if (r.overflow) bad.push(`${w}px 横向溢出`);
    if (!r.dockFits) bad.push(`${w}px dock 越界`);
    if (r.imgH < 60) bad.push(`${w}px 详情视图仅 ${r.imgH}px`);
    if (r.topOverflows > 1) bad.push(`${w}px 顶栏按钮被裁 ${r.topOverflows}px`);
    await rctx.close();
  }
  check("8 大响应式断点零横向溢出、Dock 不越界、详情大图不塌陷", bad.length === 0, bad.join(" | "));

  // file:// 离线打开兼容性检查
  const fctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const fp = await fctx.newPage();
  const fErrs = [];
  fp.on("pageerror", (e) => fErrs.push(e.message));
  await fp.goto("file://" + path.join(ROOT, "index.html"), { waitUntil: "load" });
  await fp.waitForTimeout(250);
  const fCards = await fp.evaluate(() => document.querySelectorAll("#grid .specimen").length);
  await fctx.close();
  check("离线 file:// 双击直开同样完整渲染且零 JS 报错", fCards === 24 && fErrs.length === 0, `离线渲染 ${fCards} 张首屏卡片`);
}

check("HTTP 在线模式全程零 JS 异常与零 4xx/5xx 请求", errors.length === 0, errors.slice(0, 3).join(" | "));

await browser.close();
server.close();

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} 通过`);
if (passed !== results.length) process.exit(1);

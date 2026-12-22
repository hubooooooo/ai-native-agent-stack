<div align="center">

# Specimen · AI-Native 前端开源组件与界面复用库

**看图挑界面，挑中就拿走。一键复制 AI 复刻 Prompt、真实组件源码和 Design Tokens。**

<br/>

![项目数](https://img.shields.io/badge/开源项目-302-111110?style=flat-square)
![截图](https://img.shields.io/badge/截图%20%2F%20GIF-677-111110?style=flat-square)
![npm](https://img.shields.io/badge/可装包-76-111110?style=flat-square)
![零构建](https://img.shields.io/badge/纯静态-零构建-2ea043?style=flat-square)

[🚀 快速开始](#-快速开始) · [✨ 核心能力](#-核心能力) · [☁️ 部署上线](#️-部署上线) · [🔄 扩充数据](#-扩充数据) · [← 返回仓库首页](../README.md)

<br/>

<img src="../docs/images/gallery-home.png" alt="Specimen 项目库首页" width="860">

</div>

<br/>

## 这是什么

面向 **AI Coding 学习者、课程学生与前端开发者** 的开源前端选型工具。让 AI 凭空画界面，容易画出蓝紫渐变加圆角卡片的塑料感，不如直接从成熟的 AI 产品里挑一个喜欢的，把它真实的样式和组件喂给 AI。

收录 **302 个**活跃开源项目、**677 张**本地高清截图 / GIF 动图 / 官网实拍，并自动提取每个项目的框架栈、真实组件源码、Design Tokens 色卡和 npm 安装命令。

| 分类 | 项目数 |
| :-- | :-: |
| AI 工作台 / 桌面端 | 106 |
| Agent 轨迹与编排 | 78 |
| Generative UI | 64 |
| 实时语音 / 多模态 | 54 |

---

## ✨ 核心能力

挑中一个项目后，有五种方式把它拿走。

<div align="center">
<img src="../docs/images/gallery-detail.png" alt="项目详情页，含 Prompt 复制、npm 装包与克隆命令" width="860">
</div>

<br/>

### 1. 一键复制 AI 复刻 Prompt

卡片上直接点 **「复制 AI 复刻 Prompt」**，不用填空。进详情页还能切换目标技术栈：`Next.js + shadcn/ui`、`React + Vite + Tailwind`、`Vue 3 + Tailwind`、`原生 HTML/CSS/JS`。

| 模式 | 作用 |
| :-- | :-- |
| 界面风格复刻 | 内嵌真实 CSS Token 作为硬约束，避免 AI 自由发挥出塑料感 |
| 组件源码移植 | 打包真实组件源码，附带解耦和改写指令 |
| `.cursorrules / DESIGN.md` | 生成设计系统锁死规范，让整个项目风格保持一致 |

### 2. 核心组件源码直览与单组件移植

按需懒加载项目里的核心 UI 组件。可以只复制纯净源码，也可以连同 AI 移植指令一起复制，或者一键跳到 GitHub 原文件。

### 3. Design Tokens 色卡与 Tailwind 主题

CSS 变量（Hex、RGB、OKLCH、Tailwind 的 `H S% L%` 三元组）渲染成交互色卡。单击复制单条变量、整套 `:root`，或提取出的 `tailwind.config` 主题。

### 4. 直接装包与本地极速启动

- 已发布到 npm 且通过仓库归属校验的 **76 个**项目，提供一键 `npm i` 复制
- 全部项目都生成带 `--depth 1` 浅克隆的本地启动命令，免去下载多年历史提交

### 5. 协议红绿灯与并排对比

| 等级 | 项目数 | 含义 |
| :-: | :-: | :-- |
| 🟢 宽松商用 | 197 | MIT、Apache-2.0、BSD 等，保留版权声明即可复用 |
| 🟡 附加条款 | 72 | 带品牌或商用附加条款，如 Dify、Open WebUI、n8n，复用前要读协议 |
| 🔴 传染性协议 | 33 | GPL、AGPL、SSPL，复用源码会连带开源义务 |

还支持收藏夹和同屏并排对比 2 到 4 个项目的截图、技术栈和色卡，一键生成 **「多项目融合复刻 Prompt」**，并导出《前端技术选型清单（.md）》。

---

## 🚀 快速开始

**最省事**：双击 [`index.html`](./index.html)，离线即可完整使用，同时兼容 `file://` 和 HTTP 两种加载方式。

**起本地静态服务**

```bash
npm run serve
# 浏览器打开 http://localhost:8765
```

**运行端到端测试**

```bash
npm install
npm test
```

测试覆盖功能、无障碍、响应式和性能。脚本里写死了 macOS 的 Chrome 路径（`/Applications/Google Chrome.app`），在其他系统上需要先改 `scripts/test-reuse-panel.mjs` 里的 `CHROME` 常量。

---

## ☁️ 部署上线

纯静态零构建，入口是根目录的 `index.html`，依赖同级的 `data/` 和 `media/`，已内置 `_headers` 与 `vercel.json` 缓存配置。

| 平台 | 做法 |
| :-- | :-- |
| **Cloudflare Pages**（推荐，不限流量，单文件均小于 11MB） | 上传或连接 GitHub 仓库，Build command 留空，Output directory 设为 `ai-frontend-gallery`（单独部署本目录时设为 `.`） |
| **Vercel** | 导入仓库，Root Directory 选 `ai-frontend-gallery`，无需构建 |
| **GitHub Pages** | 在 Settings → Pages 选择部署分支 |

---

## 🔄 扩充数据

往 `repos.json` 追加新仓库后，依次执行。

```bash
npm run collect                    # 增量抓取 README 图、GIF 和官网实拍
npm run analyze                    # 增量提取框架栈、Design Tokens 与组件源码
node scripts/clean-for-prod.mjs    # 生成 GIF 首帧静态封面并瘦身生产数据
```

- `collect` 需要本机有 Chrome、Chromium、Edge 或 Playwright 自带的 Chromium
- `analyze` 默认通过 jsDelivr 读取文件树，遇到失败时如果设置了环境变量 `GITHUB_TOKEN`，会再退回 GitHub API 兜底，建议设置以避免漏数据

## 目录结构

```text
ai-frontend-gallery/
├── index.html           # 单文件入口
├── repos.json           # 收录项目清单（数据源）
├── data/
│   ├── catalog.json     # 项目目录与截图索引
│   ├── reuse-profiles.js # 每个项目的框架栈、Token、npm 包、协议等级
│   └── reuse-sources/   # 提取出的真实组件源码
├── media/               # 截图、GIF 与官网实拍
└── scripts/             # 采集、分析、清洗与测试脚本
```

## 说明

截图、代码片段和元数据均来自第三方开源项目，版权归各项目作者所有。复用前请先看站内的协议提示，并遵守各项目的许可证。

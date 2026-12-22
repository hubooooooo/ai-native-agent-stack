<div align="center">

# AI-Native Agent 全栈开源项目选型手册

**从零搭一个完整的 AI Agent，每一层该选哪个开源项目，这里一次讲清楚。**

配套一个能直接看图挑界面、一键复制代码和 Prompt 的前端复用库 Specimen。

<br/>

![项目数](https://img.shields.io/badge/开源项目-302-111110?style=flat-square)
![截图](https://img.shields.io/badge/截图%20%2F%20GIF-677-111110?style=flat-square)
![架构层数](https://img.shields.io/badge/架构层-9-111110?style=flat-square)
![零构建](https://img.shields.io/badge/纯静态-零构建-2ea043?style=flat-square)
![数据核验](https://img.shields.io/badge/数据核验-2026--12--07-8a8a85?style=flat-square)

[📘 阅读选型手册](./AI-Native-Agent-全栈开源项目选型手册.md) · [🎨 打开 Specimen](./ai-frontend-gallery/index.html) · [🚀 本地运行](#-快速开始) · [🧩 六套黄金组合](#-六套黄金组合套餐)

<br/>

<img src="./docs/images/gallery-home.png" alt="Specimen 项目库首页" width="860">

</div>

<br/>

## 这个仓库是做什么的

用 Claude Code、Cursor 这类 AI Coding 工具从零搭一个 Agent 项目，最容易卡在两件事上。

- **选型选不明白**。模型网关、编排框架、MCP、RAG、记忆、沙盒、前端、评测，每一层都有十几个开源项目，Star 数高的不一定适合你，更怕选出一套互相不兼容的栈。
- **界面做不好看**。让 AI 凭空画界面，十有八九是蓝紫渐变加圆角卡片的塑料感。

仓库里放了两样东西，各解决一件事。

| | 解决什么 | 怎么用 |
| :-- | :-- | :-- |
| 📘 **选型手册** | 每一层该选谁 | 一份 Markdown，按层给出项目对照、难度分级和推荐组合 |
| 🎨 **Specimen 复用库** | 界面怎么做得像样 | 一个静态网页，看截图挑项目，复制 Prompt 或源码直接喂给 AI Coding |

---

## 📘 选型手册

手册把一个完整的 Agent 拆成九层，每层给出主流开源项目、难度标记和选型建议。所有仓库链接、Star 数和活跃状态都在 2026-12-07 用 GitHub API 核验过，已归档的项目全部剔除。

| 层 | 解决的问题 | 代表项目 |
| :-: | :-- | :-- |
| 1 | 模型调用、结构化输出与 AI 网关 | LiteLLM · Vercel AI SDK · New-API · Instructor · Ollama |
| 2 | Agent 编排与 Harness | LangGraph · OpenAI Agents · Claude Agent SDK · ADK · Mastra · Agno |
| 3 | MCP 工具生态 | FastMCP · MCP SDK · Playwright MCP · Context7 |
| 4 | Skills、上下文工程与研发工作流 | Agent Skills · Superpowers · Spec-Kit · DSPy |
| 5 | RAG、文档解析与向量库 | MinerU · Docling · Firecrawl · RAGFlow · LightRAG · Qdrant |
| 6 | Agent 记忆 | Mem0 · Graphiti · Cognee · Letta |
| 7 | 代码沙盒与浏览器操控 | E2B · OpenSandbox · Browser-Use · Stagehand |
| 8 | AI-Native 前端与 Generative UI | CopilotKit · assistant-ui · Ant Design X · AG-UI · A2UI |
| 9 | 可观测、评测与安全护栏 | Langfuse · Opik · Phoenix · Promptfoo · DeepEval · Ragas |

> 不用每一层都选最重的。一个课程级项目只要在 **模型、编排、MCP 或 Skills、RAG 或 Memory、前端** 各选一个核心项目就能跑通闭环，进阶再叠加沙盒和可观测。

难度标记统一为 🟢 极易上手（AI Coding 一次跑通）、🟡 中等（需要理解架构配置）、🔴 进阶（多组件部署或生产级）。

### 🧩 六套黄金组合套餐

| 套餐 | 技术栈 | 适合做什么 |
| :-- | :-- | :-- |
| **A · 全栈 TypeScript** | Next.js + Vercel AI SDK + Mastra + MCP TS SDK + pgvector + assistant-ui + Langfuse | AI SaaS、学习助手、效率应用 |
| **B · Python 后端 + 现代前端** | LiteLLM + LangGraph + FastMCP + Qdrant + Mem0 + CopilotKit + Opik | 审批流、金融投研、企业助手 |
| **C · 零前端基础极速版** | OpenAI Agents SDK + FastMCP + MarkItDown + Chroma + Gradio | 一天出可用 Demo |
| **D · 深度知识库 / 学术 RAG** | MinerU + LightRAG + LangGraph + Ant Design X + Ragas | 论文助手、法律医疗垂直问答 |
| **E · 深度研究与浏览器自动化** | Agno + Firecrawl + Browser-Use + E2B + morphic | 联网调研、操作网页、生成报告 |
| **F · 多模态与语音交互** | OpenAI Realtime + FastMCP + Mem0 + ElevenLabs UI | 口语陪练、智能面试官、语音导览 |

手册末尾还附了 **带学生用 AI Coding 搭 Agent 的 4 条避坑指南**，包括先写规格再写代码、给编程 Agent 接上 Context7、坚持最小闭环、用 Trace 加 Eval 做答辩评分项。

👉 [阅读完整手册](./AI-Native-Agent-全栈开源项目选型手册.md)

---

## 🎨 Specimen · AI-Native 前端开源组件与界面复用库

收录 **302 个**活跃的 AI-Native 开源项目，配 **677 张**本地高清截图、GIF 动图和官网实拍。每个项目都提取了框架栈、Design Tokens 和核心组件源码，挑中了就能拿走。

<div align="center">
<img src="./docs/images/gallery-detail.png" alt="Specimen 项目详情页，含 Prompt 复制、npm 装包与克隆命令" width="860">
</div>

### 五种「挑中即拿走」的路径

| | 能力 | 说明 |
| :-: | :-- | :-- |
| 1 | **一键复制 AI 复刻 Prompt** | 支持界面风格复刻、组件源码移植、`.cursorrules / DESIGN.md` 设计系统规范三种模式，目标栈可选 Next.js + shadcn/ui、React + Vite + Tailwind、Vue 3 + Tailwind 或原生 HTML/CSS/JS，Prompt 里内嵌真实 CSS Token 作硬约束 |
| 2 | **组件源码直览与单组件移植** | 按需懒加载项目的核心 UI 组件，可只复制纯净源码，也可连同 AI 移植指令一起复制，或跳到 GitHub 原文件 |
| 3 | **Design Tokens 色卡** | CSS 变量渲染成交互色卡，单击复制单条变量、整套 `:root` 或提取出的 `tailwind.config` 主题 |
| 4 | **直接装包与极速本地启动** | 其中 **76 个**项目有经过仓库归属校验的 npm 包，可一键复制 `npm i`，全部项目都生成带 `--depth 1` 浅克隆的启动命令 |
| 5 | **协议红绿灯与并排对比** | 一眼看出能不能商用，并排对比 2 到 4 个项目，一键生成「多项目融合复刻 Prompt」和《前端技术选型清单》 |

### 四大分类

| 分类 | 项目数 | 典型代表 |
| :-- | :-: | :-- |
| AI 工作台 / 桌面端 | 106 | opencode · Open WebUI · Claude Code · Codex · Gemini CLI |
| Agent 轨迹与编排 | 78 | n8n · AutoGPT · Dify · Langflow · RAGFlow |
| Generative UI | 64 | shadcn/ui · tldraw · CopilotKit · AG-UI · assistant-ui |
| 实时语音 / 多模态 | 54 | Stable Diffusion WebUI · ComfyUI · Remotion · Pipecat |

### 开源协议一眼看清

站内给每个项目标了商用安全等级，方便课程作业和商业项目直接判断。

| 等级 | 项目数 | 含义 |
| :-: | :-: | :-- |
| 🟢 宽松商用 | 197 | MIT、Apache-2.0、BSD 一类，保留版权声明即可复用 |
| 🟡 附加条款 | 72 | 带品牌或商用附加条款，如 Dify、Open WebUI、n8n，复用前要读协议 |
| 🔴 传染性协议 | 33 | GPL、AGPL、SSPL，复用源码会连带开源义务 |

---

## 🚀 快速开始

**最省事的方式**：克隆仓库后，直接双击 [`ai-frontend-gallery/index.html`](./ai-frontend-gallery/index.html)，离线就能完整使用。

**起一个本地静态服务**

```bash
git clone https://github.com/hubooooooo/ai-native-agent-stack.git
cd ai-native-agent-stack/ai-frontend-gallery
npm run serve
# 浏览器打开 http://localhost:8765
```

**跑端到端测试**

```bash
cd ai-frontend-gallery
npm install
npm test
```

### 部署上线

Specimen 是纯静态零构建站点，入口是 `ai-frontend-gallery/index.html`，依赖同级的 `data/` 和 `media/`，已内置 `_headers` 与 `vercel.json` 缓存配置。

| 平台 | 做法 |
| :-- | :-- |
| **Cloudflare Pages**（推荐，不限流量，单文件均小于 11MB） | 连接仓库，Build command 留空，Output directory 设为 `ai-frontend-gallery` |
| **Vercel** | 导入仓库，Root Directory 选 `ai-frontend-gallery`，无需构建 |
| **GitHub Pages** | 在 Settings → Pages 选部署分支和目录 |

### 扩充数据

往 `ai-frontend-gallery/repos.json` 追加新仓库后依次执行。

```bash
npm run collect                    # 增量抓取 README 图、GIF 和官网实拍
npm run analyze                    # 增量提取框架栈、Design Tokens 与组件源码
node scripts/clean-for-prod.mjs    # 生成 GIF 首帧封面并瘦身生产数据
```

---

## 📂 仓库结构

```text
.
├── AI-Native-Agent-全栈开源项目选型手册.md    # 选型手册正文
├── docs/images/                               # README 配图
└── ai-frontend-gallery/                       # Specimen 复用库
    ├── index.html                             # 单文件入口，直接打开即用
    ├── repos.json                             # 收录项目清单（数据源）
    ├── data/                                  # 目录、复用画像与组件源码
    ├── media/                                 # 截图、GIF 与官网实拍
    └── scripts/                               # 采集、分析、清洗与测试脚本
```

---

## 适合谁用

- **AI Coding 学习者和课程学生**：照着套餐选栈，避开互不兼容的组合。
- **带课老师**：拿手册做课程选型，拿 Specimen 给学生挑界面参考。
- **前端开发者**：想给 AI 产品找界面灵感，或者直接复用成熟的 Agent 交互组件。

## 说明

- 手册里的 Star 数和项目状态是 2026-12-07 的快照，选型前请以各仓库当前情况为准。
- Specimen 收录的是第三方开源项目的截图、代码片段和元数据，版权归各项目作者所有，复用前请先看站内的协议提示并遵守各项目许可证。

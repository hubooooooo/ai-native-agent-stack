# Specimen · AI-Native 前端开源组件与界面复用库

直接面向 **AI Coding 学习者、课程学生与前端开发者** 的 AI-Native 开源前端选型与一键代码/提示词复用平台。收录 **302 个**活跃开源项目、**677 张**本地高清截图 / GIF 动图 / 官网实拍，以及自动提取的真实前端组件源码、Design Tokens 色卡与 npm 安装命令。

## 1. 核心能力（5 种「挑中即拿走」路径）

1. **一键复制 AI 编程提示词（无需填空，支持跨框架改写）**
   - 卡片直接点击 **「复制 AI 复刻 Prompt」**，或在详情工作台切换目标技术栈（`Next.js + shadcn/ui`、`React + Vite + Tailwind`、`Vue 3 + Tailwind`、`原生 HTML/CSS/JS`）；
   - 提供三种模式：**界面风格复刻 Prompt**（内嵌真实 CSS Token 硬约束，杜绝 AI 蓝紫渐变塑料感）、**组件源码移植 Prompt**（打包真实组件源码 + 解耦指令）、**`.cursorrules / DESIGN.md` 设计系统锁死规范**。
2. **核心组件源码直览与单组件移植**
   - 按需懒加载项目中的核心 UI 组件源码，既可 **「仅复制纯净源码」**，也可 **「复制此单组件 + AI 移植指令」**，或一键跳转 GitHub 原文件。
3. **Design Tokens 色卡与 Tailwind 主题一键复制**
   - 自动将 CSS 变量（含 Hex / RGB / OKLCH / Tailwind `H S% L%` 空格三元组）渲染为交互式色卡，支持单击复制单条变量、整套 `:root` CSS 变量，以及提取出的 `tailwind.config` 主题配置。
4. **直接装包与本地极速启动（Quickstart CLI）**
   - 对已发布到 npm 且经仓库归属校验的 **76 个项目** 提供一键 `npm i` 复制；
   - 对全部项目生成带 `--depth 1` 浅克隆的极速本地运行命令。
5. **开源协议商用安全红绿灯 + 多项目并排对比（支持融合风格 Prompt）**
   - 直观区分 **宽松商用（MIT / Apache-2.0 / BSD）**、**附加商用/品牌条款（如 Dify / Open WebUI / n8n）** 与 **传染性协议（GPL / AGPL / SSPL）**；
   - 支持收藏夹、同屏并排对比 2~4 个项目的截图/技术栈/色卡，并一键生成 **「多项目融合复刻 Prompt」** 与导出 **《前端技术选型清单 (.md)》**。

## 2. 本地运行与测试

- **离线直接打开**：双击 [index.html](./index.html) 即可完整使用（内置 `file://` 与 HTTP 双兼容数据加载）。
- **本地静态服务**：
  ```bash
  npm run serve
  # 浏览器访问 http://localhost:8765
  ```
- **运行全量端到端自动化测试**：
  ```bash
  node scripts/test-reuse-panel.mjs
  ```

## 3. 一键上线部署指南

本项目为**纯静态零构建架构**（入口为根目录 `index.html`，依赖同级 `data/` 与 `media/` 目录，已内置 `_headers` 与 `vercel.json` 缓存配置）：

- **Cloudflare Pages（推荐，免费不限流量带宽，单文件均 < 11MB）**：
  将 `ai-frontend-gallery` 作为静态根目录直接上传或连接 GitHub 仓库（Build command 留空，Output directory 设为 `ai-frontend-gallery` 或 `.`）。
- **GitHub Pages / Vercel**：
  推送到 GitHub 后在 Settings → Pages 选择部署分支，或导入 Vercel 静态站点直接发布。

## 4. 数据增量扩充与维护

往 `repos.json` 追加新仓库后：
```bash
npm run collect              # 增量抓取 README 图 / GIF / 官网实拍
npm run analyze              # 增量提取框架栈、Design Tokens 与组件源码
node scripts/clean-for-prod.mjs  # 生成 GIF 首帧静态封面并瘦身生产数据
```

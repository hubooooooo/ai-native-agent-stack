# AI-Native Agent 全栈开源项目选型手册

面向通过 AI Coding（Claude Code / Cursor 等）从零搭建完整 AI-Native Agent 项目的学生与开发者。

- 📘 [全栈开源项目选型手册](./AI-Native-Agent-全栈开源项目选型手册.md)：八层架构全景 + 每层主流开源项目选型对照
- 🎨 [Specimen · AI-Native 前端开源组件与界面复用库](./ai-frontend-gallery/)：302 个活跃开源项目、677 张高清截图 / GIF、真实组件源码、Design Tokens 色卡与一键 AI 复刻 Prompt（直接打开 [index.html](./ai-frontend-gallery/index.html) 即可离线使用）

## 本地运行

```bash
cd ai-frontend-gallery
npm run serve
# 浏览器访问 http://localhost:8765
```

## 部署

纯静态零构建，入口 `ai-frontend-gallery/index.html`。推荐 Cloudflare Pages / GitHub Pages / Vercel，详见 [ai-frontend-gallery/README.md](./ai-frontend-gallery/README.md)。
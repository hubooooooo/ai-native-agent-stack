# AI-Native Agent 全栈开源项目选型手册（学生 AI Coding 实战版）

> **数据核验时间**：2026-12-07（全部仓库链接、Star 数、活跃与归档状态均经 GitHub API 实时核验，已清除全部已归档项目）
> **配套工具**：如果你希望**直接看图挑前端界面并一键复制代码 / AI 复刻 Prompt / 配色 Token**，请打开 👉 [AI-Native 前端开源组件与界面复用库 (index.html)](./ai-frontend-gallery/index.html)（含 **302 个**活跃开源项目的 **677 张**高清截图 / GIF / 官网实拍、真实组件源码与一键移植指令）。
> **适用对象**：通过 **AI Coding**（Claude Code / Cursor / Antigravity / Codex 等）从零搭建完整 AI-Native Agent 项目的学生与开发者。

---

## 全栈架构全景：一个完整的 AI-Native Agent 由哪些积木组成？

```mermaid
flowchart TB
    subgraph L8["8. AI-Native 前端与交互层"]
        FE["对话/画布/Generative UI/HITL 审批<br/>(CopilotKit / assistant-ui / Ant Design X / AG-UI / A2UI)"]
    end

    subgraph L2["2. Agent 编排与 Harness 层"]
        ORCH["任务规划 / 状态机 / 多 Agent 协作<br/>(LangGraph / OpenAI Agents / Claude Agent SDK / ADK / Mastra / Agno)"]
    end

    subgraph L4["4. Skills & 上下文工程"]
        SKILLS["可复用领域技能 / SDD 规范 / 上下文压缩<br/>(Agent Skills / Superpowers / Spec-Kit / DSPy)"]
    end

    subgraph L3["3. MCP 工具生态"]
        MCP["标准化工具接入<br/>(FastMCP / MCP SDK / Playwright MCP / Context7)"]
    end

    subgraph L5["5. RAG & 知识层"]
        RAG["文档解析 + 检索<br/>(MinerU / Docling / Firecrawl / RAGFlow / LightRAG / PageIndex / Qdrant)"]
    end

    subgraph L6["6. Memory 记忆层"]
        MEM["短期会话 + 长期画像/知识图谱<br/>(Mem0 / Graphiti / OpenViking / Cognee / Letta)"]
    end

    subgraph L7["7. 沙盒与执行环境"]
        SBX["安全代码执行 / 浏览器操控<br/>(E2B / OpenSandbox / Browser-Use / Stagehand / Agent-Browser)"]
    end

    subgraph L1["1. 模型调用与 AI 网关层"]
        LLM["统一路由 / 结构化输出 / 本地推理<br/>(LiteLLM / Vercel AI SDK / New-API / Instructor / Ollama)"]
    end

    subgraph L9["9. 可观测性、评测与安全护栏"]
        OBS["Trace 追踪 / 自动化评测 / Guardrails<br/>(Langfuse / Opik / Phoenix / Promptfoo / DeepEval / Ragas)"]
    end

    FE <-->|AG-UI / SSE / MCP-UI| ORCH
    ORCH --> SKILLS
    ORCH --> MCP
    ORCH --> RAG
    ORCH --> MEM
    ORCH --> SBX
    ORCH --> LLM
    ORCH -.-> OBS
    LLM -.-> OBS
```

**使用方式**：
- 无需每一层都选最重的项目！一个完整的课程项目只需在 **1（模型）+ 2（编排）+ 3/4（MCP 或 Skills）+ 5/6（RAG 或 Memory 二选一）+ 8（前端）** 各选 1 个核心项目即可跑通闭环；进阶同学可叠加 **7（沙盒/浏览器）** 和 **9（可观测性/评测）**。
- 难度标记说明：🟢 极易上手（AI Coding 一次跑通）｜🟡 中等（需理解架构配置）｜🔴 进阶（多组件部署/生产级）。

---

## 一、模型调用、结构化输出与 AI 网关（Model Calling & Gateway）

解决“如何稳定调用 100+ 大模型、保证 JSON 结构化输出、管理多模型 Key 与本地推理”。

| 项目 | Stars | 语言 / 协议 | 难度 | 定位与选型建议 |
| :--- | :---: | :---: | :---: | :--- |
| [BerriAI/litellm](https://github.com/BerriAI/litellm) | 64.6k | Python/Rust | 🟢 | **Python 统一调用 100+ 模型首选**。统一 OpenAI 格式接口、成本追踪、重试与降级（Fallback）。 |
| [vercel/ai](https://github.com/vercel/ai) | 28.4k | TypeScript | 🟢 | **TS/JS 全栈模型调用事实标准**。原生流式输出、结构化对象生成（`generateObject`）、Tool Calling。 |
| [567-labs/instructor](https://github.com/567-labs/instructor) | 14.2k | Python · MIT | 🟢 | **结构化输出神器**。基于 Pydantic 强类型校验 + 自动重试，让 LLM 稳定吐出合规 JSON。 |
| [openai/openai-python](https://github.com/openai/openai-python) | 32.3k | Python · Apache-2.0 | 🟢 | OpenAI 官方 SDK，几乎所有国产/开源模型 API（DeepSeek/Qwen/GLM/Kimi）均兼容其协议。 |
| [anthropics/anthropic-sdk-python](https://github.com/anthropics/anthropic-sdk-python) | 4.1k | Python · Apache-2.0 | 🟢 | Claude 官方 Python SDK（原生支持 Extended Thinking、Prompt Caching、Tool Use）。 |
| [googleapis/python-genai](https://github.com/googleapis/python-genai) | 4.1k | Python · Apache-2.0 | 🟢 | Google Gemini 官方新版统一 SDK（原生多模态视频/音频/长上下文）。 |
| [QuantumNous/new-api](https://github.com/QuantumNous/new-api) | 53.1k | Go · AGPL-3.0 | 🟡 | **国内最流行的自托管 AI 网关**。将 OpenAI / Claude / Gemini / 国产模型统一分发、限额计费（适合老师给全班统一发教学 Key）。 |
| [Portkey-AI/gateway](https://github.com/Portkey-AI/gateway) | 13.5k | TS · MIT | 🟡 | 轻量高速 AI 网关，内置 1,600+ 模型路由与 50+ 安全护栏（Guardrails）。 |
| [higress-group/higress](https://github.com/higress-group/higress) | 9.9k | Go · Apache-2.0 | 🔴 | 阿里开源云原生 AI 网关，支持模型路由、MCP 代理与限流缓存。 |
| [ollama/ollama](https://github.com/ollama/ollama) | 189.3k | Go · MIT | 🟢 | **本地跑开源模型首选**。一行命令本地启动 Qwen / DeepSeek / GLM / Gemma，零 API 成本做实验。 |
| [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) | 137.7k | C++ · MIT | 🟡 | 端侧/消费级显卡高性能本地推理引擎底层。 |
| [vllm-project/vllm](https://github.com/vllm-project/vllm) / [sgl-project/sglang](https://github.com/sgl-project/sglang) | 98.3k / 39.4k | Python · Apache-2.0 | 🔴 | 生产级高吞吐 GPU 模型推理服务框架（有实验室 GPU 服务器时使用）。 |

---

## 二、Agent 编排框架与 Harness（Agent Frameworks & Orchestration）

决定 Agent 如何思考、规划、调用工具、管理状态以及多 Agent 协同。

### 2.1 Python 代码驱动框架（最丰富）
| 项目 | Stars | 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph) | 45.9k | MIT | 🟡 | **工业界最通用的有状态 Agent 编排框架**。图状态机、Checkpoint 持久化、时间旅行回滚、HITL 审批一应俱全。 |
| [openai/openai-agents-python](https://github.com/openai/openai-agents-python) | 31.1k | MIT | 🟢 | **极简多 Agent 框架**。概念极其干净（Agent / Handoff / Guardrail / Tool），非常适合学生第一次写多 Agent。 |
| [anthropics/claude-agent-sdk-python](https://github.com/anthropics/claude-agent-sdk-python) | 8.7k | MIT | 🟢 | Claude Code 同款 Agent Harness SDK，原生集成工具循环、子 Agent、Skills 与 MCP。 |
| [google/adk-python](https://github.com/google/adk-python) | 22.6k | Apache-2.0 | 🟢 | Google 官方 Agent Development Kit，代码优先，自带调试 UI（`adk web`）与评测工具。 |
| [pydantic/pydantic-ai](https://github.com/pydantic/pydantic-ai) | 21.6k | MIT | 🟢 | **Python 类型安全典范**。把 FastAPI/Pydantic 的开发体验带入 Agent，AI Coding 写起来极少出错。 |
| [agno-agi/agno](https://github.com/agno-agi/agno) | 43.4k | Apache-2.0 | 🟢 | 轻量高性能自管理 Agent 平台，内置记忆、知识库、多模态与配套前端 `agent-ui`。 |
| [crewAIInc/crewAI](https://github.com/crewAIInc/crewAI) | 61.6k | MIT | 🟢 | 经典角色扮演式（Role-Playing）多 Agent 协作框架，概念直观、适合做分工类课程作业。 |
| [huggingface/smolagents](https://github.com/huggingface/smolagents) | 30.7k | Apache-2.0 | 🟢 | **CodeAgent 代表**（让模型直接写 Python 代码执行而非 JSON Tool Call），代码极少，最适合读源码学原理。 |
| [microsoft/agent-framework](https://github.com/microsoft/agent-framework) | 活跃演进 | MIT | 🟡 | 微软新一代统一多 Agent 框架（Python/.NET）；注：原经典框架 `microsoft/autogen` 已于 2026-11 官方归档，新项目请直接选用此框架。 |
| [camel-ai/camel](https://github.com/camel-ai/camel) | 18.1k | Apache-2.0 | 🟡 | 学术界与开源社区常用的大规模多 Agent 协作与数据合成框架。 |
| [QwenLM/Qwen-Agent](https://github.com/QwenLM/Qwen-Agent) | 17.3k | Apache-2.0 | 🟢 | 通义千问官方 Agent 框架，内置 Function Calling、MCP、Code Interpreter 与 RAG。 |

### 2.2 TypeScript / 全栈 Web 友好框架（前后端同语言，AI Coding 效率极高）
| 项目 | Stars | 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [mastra-ai/mastra](https://github.com/mastra-ai/mastra) | 30.0k | Apache-2.0 | 🟢 | **现代 TypeScript Agent 首选框架**。原生覆盖 Agents、Workflows、RAG、Memory、MCP、Evals，完美契合 Next.js。 |
| [VoltAgent/voltagent](https://github.com/VoltAgent/voltagent) | 11.1k | MIT | 🟢 | 开源 TypeScript Agent 工程框架，自带可视化工作流调试控制台。 |
| [strands-agents/harness-sdk](https://github.com/strands-agents/harness-sdk) | 9.4k | Apache-2.0 | 🟡 | AWS 开源的端到端 Agent Harness SDK（支持 Python & TypeScript）。 |
| [anthropics/claude-agent-sdk-typescript](https://github.com/anthropics/claude-agent-sdk-typescript) | 1.9k | MIT | 🟢 | Claude Agent SDK 的 TypeScript 版本。 |
| [google/adk-js](https://github.com/google/adk-js) | 1.5k | Apache-2.0 | 🟢 | Google ADK 的 TypeScript 版本。 |

### 2.3 低代码 / 可视化编排平台（零代码到半代码对比教学）
| 项目 | Stars | 技术栈 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [n8n-io/n8n](https://github.com/n8n-io/n8n) | 213.2k | TypeScript | 🟢 | 全球最火的可视化自动化工作流 + AI Agent 编排引擎，400+ 外部服务连接器。 |
| [langgenius/dify](https://github.com/langgenius/dify) | 162.5k | Python/TS | 🟢 | 一站式 Agent Workflow + RAG + 模型管理开源平台，适合做产品原型对比。 |
| [labring/FastGPT](https://github.com/labring/FastGPT) | 30.1k | TypeScript | 🟢 | 中文生态极其成熟的知识库问答与工作流编排平台。 |
| [activepieces/activepieces](https://github.com/activepieces/activepieces) | 25.9k | TypeScript | 🟢 | AI 工作流自动化平台，内置约 400 个现成 MCP Server 供 Agent 调用。 |
| [coze-dev/coze-studio](https://github.com/coze-dev/coze-studio) | 21.8k | Go/TS · Apache-2.0 | 🟡 | 字节开源的 Coze Studio，可视化搭建、调试和发布 Agent。 |

---

## 三、MCP 生态（Model Context Protocol — 工具连接标准）

MCP 是 Agent 连接外部世界（数据库、文件系统、GitHub、浏览器、API）的“USB-C 接口”。

| 项目 | Stars | 语言 / 协议 | 难度 | 定位与选型建议 |
| :--- | :---: | :---: | :---: | :--- |
| [PrefectHQ/fastmcp](https://github.com/PrefectHQ/fastmcp) | 28.9k | Python · Apache-2.0 | 🟢 | **Python 写 MCP Server/Client 的最佳方式**（类 FastAPI 装饰器语法，10 行代码写出一个 MCP 工具）。 |
| [modelcontextprotocol/python-sdk](https://github.com/modelcontextprotocol/python-sdk) | 25.1k | Python · MIT | 🟢 | MCP 官方 Python SDK。 |
| [modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) | 13.9k | TS · MIT | 🟢 | MCP 官方 TypeScript SDK。 |
| [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) | 92.6k | TS/Python | 🟢 | MCP 官方参考 Server 集合（Filesystem、Git、Memory、Fetch 等，最好的学习模板）。 |
| [modelcontextprotocol/inspector](https://github.com/modelcontextprotocol/inspector) | 11.4k | TS | 🟢 | **MCP 官方可视化调试器**。学生写完 MCP Server 后必用的联调与测试工具。 |
| [punkpeye/awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers) | 98.9k | Curated List | 🟢 | 最大的开源 MCP Server 导航大全，学生选题找工具必逛。 |
| [upstash/context7](https://github.com/upstash/context7) | 65.9k | TS · MIT | 🟢 | **AI Coding 必备 MCP**！实时把任意开源库最新官方文档注入给编程 Agent，大幅降低代码幻觉。 |
| [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) | 61.0k | TS · Apache-2.0 | 🟢 | 让 Agent 直接操控 Chrome DevTools 检查 DOM、网络请求、Console 报错与截图。 |
| [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) | 40.6k | TS · Apache-2.0 | 🟢 | 微软官方 Playwright MCP Server，通过可访问性树让 Agent 稳定操作网页。 |
| [github/github-mcp-server](https://github.com/github/github-mcp-server) | 35.0k | Go · MIT | 🟢 | GitHub 官方 MCP Server，让 Agent 直接操作 Issue/PR/代码仓库。 |
| [ComposioHQ/composio](https://github.com/ComposioHQ/composio) | 31.5k | TS/Python | 🟢 | 聚合 1,000+ SaaS 工具包（OAuth 鉴权、工具搜索、沙盒工作区），解决企业工具鉴权痛点。 |
| [mcp-use/mcp-use](https://github.com/mcp-use/mcp-use) | 11.1k | TS · MIT | 🟢 | 全栈 MCP 框架，支持开发兼容 ChatGPT/Claude 的 MCP Apps 与自定义 MCP Client。 |
| [open-webui/mcpo](https://github.com/open-webui/mcpo) | 4.4k | Python · MIT | 🟢 | 一键把任意 MCP Server 代理转为标准 OpenAPI/REST 接口。 |
| [modelcontextprotocol/ext-apps](https://github.com/modelcontextprotocol/ext-apps) / [MCP-UI-Org/mcp-ui](https://github.com/MCP-UI-Org/mcp-ui) | 3.2k / 5.3k | TS · Apache-2.0 | 🟡 | **MCP Apps / UI over MCP**，让 MCP 工具直接返回可交互嵌入式界面。 |
| [a2aproject/A2A](https://github.com/a2aproject/A2A) | 26.9k | 多语言 · Apache-2.0 | 🟡 | **Agent2Agent（A2A）开放协议**（与 MCP、AG-UI 并列三大核心协议），解决跨框架多 Agent 互操作通信。 |
| [agentclientprotocol/agent-client-protocol](https://github.com/agentclientprotocol/agent-client-protocol) | 4.8k | Rust/TS · Apache-2.0 | 🟡 | **ACP 协议**，标准化代码编辑器/客户端与任意 Coding Agent 之间的通信契约。 |

---

## 四、Agent Skills、上下文工程与 AI Coding 研发工作流

2025–2026 年 Agent 工程最大演进之一：通过 **Skills（标准化领域技能包）**、**Spec-Driven Development（规范驱动开发）** 与 **上下文优化** 显著提升 Agent 与 AI Coding 的确定性。

| 项目 | Stars | 定位类型 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [agentskills/agentskills](https://github.com/agentskills/agentskills) | 27.9k | 开放规范 | 🟢 | **Agent Skills 开放标准规范与文档**（`SKILL.md` 格式标准，教学讲授 Skills 原理必读）。 |
| [anthropics/skills](https://github.com/anthropics/skills) | 204.8k | 官方技能库 | 🟢 | Anthropic 官方 Agent Skills 仓库，含文档处理、前端设计、工作流等标杆示例。 |
| [obra/superpowers](https://github.com/obra/superpowers) | 333.4k | AI 研发方法论 | 🟢 | 极受欢迎的 Agentic Skills 框架与软件工程方法论（头脑风暴→计划→TDD→评审）。 |
| [mattpocock/skills](https://github.com/mattpocock/skills) | 340.6k | 工程技能集 | 🟢 | 面向真实软件工程师的高质量 `.agents` Skills 实战集合。 |
| [affaan-m/ECC](https://github.com/affaan-m/ECC) | 317.2k | Harness 优化 | 🟡 | Agent Harness 性能优化体系（Skills、本能规则、记忆、安全与研究流）。 |
| [github/spec-kit](https://github.com/github/spec-kit) | 154.0k | SDD 规范开发 | 🟢 | **GitHub 官方 Spec-Driven Development 工具包**。强烈建议教学生用它先写 Spec 再让 AI Coding 写代码！ |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 126.0k | 前端审美技能 | 🟢 | 提升 AI Coding 前端视觉品味的 Skill（避免千篇一律的“AI 塑料感”界面）。 |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | 136.7k | 设计系统规范 | 🟢 | 将顶级品牌设计系统提炼为 `DESIGN.md`，直接喂给 AI Coding 做出高质感前端界面。 |
| [miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop) | 11.0k | 反模板规则 | 🟢 | 专门过滤 AI 生成平庸 UI 设计、套话文案与样板代码的工程规则集。 |
| [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | 122.9k | 生产工程技能 | 🟢 | Google Chrome 架构师 Addy Osmani 整理的生产级 AI Coding 工程技能集。 |
| [headroomlabs-ai/headroom](https://github.com/headroomlabs-ai/headroom) | 81.6k | 上下文压缩 | 🟡 | 在工具输出、日志、RAG 片段送入 LLM 前自动压缩，减少 Token 消耗与上下文污染。 |
| [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills) | 37.8k | 技能导航 | 🟢 | 1,000+ 官方与社区 Agent Skills 精选导航，兼容 Claude Code / Codex / Cursor 等。 |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) / [openai/skills](https://github.com/openai/skills) | 35.5k / 29.3k | 官方技能库 | 🟢 | Vercel 与 OpenAI 官方维护的 Agent Skills 集合。 |
| [stanfordnlp/dspy](https://github.com/stanfordnlp/dspy) | 39.4k | 提示词编程 | 🔴 | 斯坦福开源“用编程而非手调 Prompt”框架，自动编译优化提示词与少样本示例。 |

---

## 五、RAG、文档解析、网页采集与向量数据库（RAG & Knowledge）

构建企业知识库、论文助手、客服问答等 Agent 的核心地基。

### 5.1 RAG 框架与新一代检索范式
| 项目 | Stars | 语言 / 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [infiniflow/ragflow](https://github.com/infiniflow/ragflow) | 95.2k | Go/Python · Apache-2.0 | 🟡 | **开源 RAG 引擎标杆**。深度文档理解 + 可视化切片 + 引用溯源，现已演进为 Agent-Native 上下文基础设施。 |
| [run-llama/llama_index](https://github.com/run-llama/llama_index) | 53.2k | Python · MIT | 🟡 | 最全面的文档索引、多路召回、查询改写与 Agentic Workflow 框架。 |
| [HKUDS/LightRAG](https://github.com/HKUDS/LightRAG) | 41.0k | Python · MIT | 🟢 | **轻量级 GraphRAG 首选**（EMNLP 2025）。比微软 GraphRAG 成本低得多、速度快，极适合教学实战。 |
| [VectifyAI/PageIndex](https://github.com/VectifyAI/PageIndex) | 40.9k | Python · MIT | 🟢 | **无向量推理型 RAG（Vectorless RAG）代表**！用层级目录树 + LLM 推理定位长文档页码，无需切块和向量库，思想极具启发性。 |
| [microsoft/graphrag](https://github.com/microsoft/graphrag) | 36.9k | Python · MIT | 🔴 | 微软官方知识图谱 RAG，适合全局总结类问答（Token 消耗较高）。 |
| [deepset-ai/haystack](https://github.com/deepset-ai/haystack) | 27.2k | Python · Apache-2.0 | 🟡 | 模块化、面向生产环境的 Pipeline 式 RAG 与上下文工程框架。 |
| [HKUDS/RAG-Anything](https://github.com/HKUDS/RAG-Anything) | 25.5k | Python · MIT | 🟢 | All-in-One 多模态 RAG 框架，统一处理文本、图表、公式、表格与图片。 |
| [pathwaycom/pathway](https://github.com/pathwaycom/pathway) | 61.9k | Python | 🔴 | 实时流式 ETL + 增量实时更新的 Live RAG 引擎。 |

### 5.2 文档解析 & 网页采集（Garbage in, Garbage out 的关键）
| 项目 | Stars | 语言 / 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [firecrawl/firecrawl](https://github.com/firecrawl/firecrawl) | 217.3k | TS · AGPL-3.0 | 🟢 | **网页转 LLM Markdown 首选**。一键把任意网站抓成干净 Markdown/结构化数据供 Agent 使用。 |
| [microsoft/markitdown](https://github.com/microsoft/markitdown) | 200.0k | Python · MIT | 🟢 | 微软开源轻量转换器，几行代码把 Word/PPT/Excel/PDF/音频转成 Markdown。 |
| [unclecode/crawl4ai](https://github.com/unclecode/crawl4ai) | 88.5k | Python · Apache-2.0 | 🟢 | 专为 AI Agent 打造的开源异步网页爬虫与信息抽取框架。 |
| [opendatalab/MinerU](https://github.com/opendatalab/MinerU) | 84.8k | Python | 🟡 | **复杂 PDF 解析王者**（学术论文双栏、公式、表格、扫描件高精度转 Markdown/JSON）。 |
| [docling-project/docling](https://github.com/docling-project/docling) | 71.5k | Python · MIT | 🟢 | IBM 开源企业级文档解析器，对 PDF/DOCX/HTML/PPTX 版面还原极佳，无痛对接主流框架。 |

### 5.3 向量与混合检索引擎
| 项目 | Stars | 难度 | 选型建议 |
| :--- | :---: | :---: | :--- |
| [chroma-core/chroma](https://github.com/chroma-core/chroma) | 29.8k | 🟢 | **教学入门最省心**，`pip install chromadb` 本地嵌入式零配置直接跑。 |
| [lancedb/lancedb](https://github.com/lancedb/lancedb) | 12.0k | 🟢 | **嵌入式多模态向量库**（无服务端进程，直接写本地文件/S3，支持全文+向量混合检索）。 |
| [pgvector/pgvector](https://github.com/pgvector/pgvector) | 23.9k | 🟢 | **全栈项目最推荐**：如果你本来就要用 PostgreSQL 存用户和会话，加一个插件就能同时做向量检索！ |
| [qdrant/qdrant](https://github.com/qdrant/qdrant) | 35.9k | 🟡 | Rust 编写的高性能向量库，过滤检索（Payload Filtering）和混合检索能力极强，Docker 一键起。 |
| [milvus-io/milvus](https://github.com/milvus-io/milvus) / [weaviate/weaviate](https://github.com/weaviate/weaviate) | 46.8k / 17.0k | 🔴 | 云原生大规模分布式向量数据库（适合海量数据生产场景）。 |

---

## 六、Agent 记忆系统与上下文数据库（Agent Memory）

让 Agent 不再“聊完就忘”，具备跨会话用户画像、经验沉淀与自我进化能力。

| 项目 | Stars | 语言 / 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [mem0ai/mem0](https://github.com/mem0ai/mem0) | 70.1k | Python · Apache-2.0 | 🟢 | **最易接入的通用 Agent 记忆层**。几行代码赋予 Agent 用户级/会话级/Agent 级长期记忆。 |
| [hindsightai/hindsight](https://github.com/hindsightai/hindsight) | 65.1k | Python | 🟡 | 新一代可学习、可反思的 Agent 记忆系统（Agent Memory That Learns）。 |
| [volcengine/OpenViking](https://github.com/volcengine/OpenViking) | 43.2k | Python | 🟡 | **火山引擎开源自进化上下文数据库**，将 Agent Memory、知识 RAG 与 Skills 统一管理。 |
| [topoteretes/cognee](https://github.com/topoteretes/cognee) | 33.9k | Python · Apache-2.0 | 🟡 | 将非结构化数据与对话转化为持久语义知识图谱的开源记忆引擎。 |
| [getzep/graphiti](https://github.com/getzep/graphiti) | 33.3k | Python · Apache-2.0 | 🟡 | **时序知识图谱记忆引擎**。特别擅长追踪“随时间变化的事实”（如用户偏好变更、项目状态演进）。 |
| [letta-ai/letta](https://github.com/letta-ai/letta) | 25.7k | Python · Apache-2.0 | 🟡 | 原 MemGPT 演进，经典“类操作系统分页内存管理”有状态 Agent 平台。 |
| [NevaMind-AI/memU](https://github.com/NevaMind-AI/memU) | 14.7k | Python | 🟢 | 面向跨 Agent 共享的个人记忆基础设施。 |
| [EverMind-AI/EverOS](https://github.com/EverMind-AI/EverOS) | 14.1k | Python · Apache-2.0 | 🟢 | Local-first、Markdown 原生、用户自有且跨应用可携带的 Agent 记忆层。 |

---

## 七、代码执行沙盒与 Browser / Computer Use（执行环境层）

赋予 Agent “动手能力”：安全运行生成的代码、操作浏览器完成真实任务、甚至操控桌面 OS。

| 项目 | Stars | 语言 / 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [browser-use/browser-use](https://github.com/browser-use/browser-use) | 122.8k | Python · MIT | 🟢 | **最火的浏览器操控 Agent 基础设施**，让 LLM 看懂网页并自主点击、填表、抓取、下单。 |
| [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser) | 55.7k | Rust · Apache-2.0 | 🟢 | Vercel 开源的专为 AI Agent 设计的轻量高速浏览器自动化 CLI。 |
| [browserbase/stagehand](https://github.com/browserbase/stagehand) | 26.3k | TS · MIT | 🟢 | TypeScript 浏览器自动化 SDK，结合确定性 Playwright 代码与自然语言 `act`/`extract`。 |
| [jackwener/OpenCLI](https://github.com/jackwener/OpenCLI) | 31.8k | JS | 🟢 | 把任意网站变成 CLI，让 AI Agent 复用你已登录的浏览器会话进行操作。 |
| [steel-dev/steel-browser](https://github.com/steel-dev/steel-browser) | 8.1k | TS · Apache-2.0 | 🟡 | 开箱即用的开源浏览器沙盒 API（支持反检测、会话持久化与代理）。 |
| [trycua/cua](https://github.com/trycua/cua) | 34.4k | Rust · MIT | 🔴 | **Computer-Use 2.0 跨系统沙盒**（支持 macOS/Linux/Windows 桌面操控与评测）。 |
| [opensandbox-group/OpenSandbox](https://github.com/opensandbox-group/OpenSandbox) | 18.2k | Go · Apache-2.0 | 🟡 | 阿里等社区推动的高性能、安全可扩展 AI Agent 沙盒运行时（注：原 `daytonaio/daytona` 已于 2026-07 归档，建议优先选 OpenSandbox 或 E2B）。 |
| [e2b-dev/E2B](https://github.com/e2b-dev/E2B) | 15.1k | Python/TS · Apache-2.0 | 🟢 | **Agent 代码解释器与微虚拟机沙盒标杆**（毫秒级启动隔离环境，非常适合做数据分析/代码生成 Agent）。 |

---

## 八、AI-Native 前端与 Generative UI（交互表现层）

> 💡 **强烈推荐配合本地看图选片台选型**：[打开 AI-Native 前端可视化选片台](./ai-frontend-gallery/index.html)（含 **302 个**高纯度活跃项目的 636 张本地高清截图、GIF 与官网实拍；原 `Chainlit/chainlit`、`langchain-ai/agent-chat-ui`、`langchain-ai/open-canvas` 均已于 2026 年官方归档，下表已全部替换为活跃主力项）。

| 交互形态 / 层级 | 推荐项目 | Stars | 技术栈 | 一句话选型理由（经源码目录核验） |
| :--- | :--- | :---: | :---: | :--- |
| **交互协议** | [ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui) | 22.7k | TS | Agent-前端双向事件流标准协议（状态 JSON Patch、工具流、HITL）。 |
| **生成式 UI** | [vercel-labs/json-render](https://github.com/vercel-labs/json-render) / [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) / [thesysdev/openui](https://github.com/thesysdev/openui) | 20.0k / 19.5k / 20.4k | TS / 跨端 | 三大主流声明式流式 Generative UI 框架，支持受控组件目录与跨端原生渲染。 |
| **全栈前端框架** | [CopilotKit/CopilotKit](https://github.com/CopilotKit/CopilotKit) / [CopilotKit/OpenIntelligentUI](https://github.com/CopilotKit/OpenIntelligentUI) | 39.2k / 4.4k | React/Vue/Angular | 把 Agent 深度嵌入业务 App（CoAgents + 共享状态 + HITL + 动态交互卡片）的首选。 |
| **Agent 前端底座** | [assistant-ui/assistant-ui](https://github.com/assistant-ui/assistant-ui) | 13.6k | React/TS | 68 包高纯度 Agent 底座，原生覆盖 AG-UI / A2A / MCP / Generative UI / LangGraph / ADK。 |
| **高纯度 Agent 组件** | [vercel/ai-elements](https://github.com/vercel/ai-elements)（正并入 `shadcn/ui`）/ [vuepont/ai-elements-vue](https://github.com/vuepont/ai-elements-vue) | 2.5k / 1.2k | React / Vue 3 | 实打实 49 个纯 Agent 组件（Artifact/Canvas/Checkpoint/Confirmation/Sandbox/Terminal/Tool）。 |
| **shadcn AI 积木** | [ibelick/prompt-kit](https://github.com/ibelick/prompt-kit) / [kokonut-labs/kokonutui](https://github.com/kokonut-labs/kokonutui)（`ai-*` 子集） | 3.2k / 2.5k | React + Tailwind | 源码直拷，AI Coding 零阻力；`kokonutui` 开源了 40+ 个 `ai-*` 审批/Diff/分支/交接组件。 |
| **企业对话组件** | [ant-design/x](https://github.com/ant-design/x) / [vercel/streamdown](https://github.com/vercel/streamdown) | 4.9k / 5.8k | React | `Ant Design X` 适合国内 B 端对话中心应用；`streamdown` 解决流式 Markdown 闪烁。 |
| **空间画布 / 节点编排** | [xyflow/xyflow](https://github.com/xyflow/xyflow) / [tldraw/tldraw](https://github.com/tldraw/tldraw) / [simstudioai/sim](https://github.com/simstudioai/sim) | 39.3k / 51.8k / 活跃 | React/Vue/Svelte | 跳出聊天框的典型范式：多 Agent 节点编排画布与无限空间协作画布。 |
| **AI 协同文档编辑器** | [udecode/plate](https://github.com/udecode/plate) / [TypeCellOS/BlockNote](https://github.com/TypeCellOS/BlockNote) | 16.7k / 10.4k | React + shadcn | 类 Notion AI / Cursor-for-Docs 划词流式改写、Diff 审阅与块级协同编辑底座。 |
| **人机共驾 / 调试面板** | [microsoft/magentic-ui](https://github.com/microsoft/magentic-ui) / [google/adk-web](https://github.com/google/adk-web) | 10.1k / 1.1k | Python / TS | 分别演示“随时接管/审批的浏览器共驾界面”与“Event/State/Trace 开发者调试台”。 |
| **实时语音 / 多模态 UI** | [elevenlabs/ui](https://github.com/elevenlabs/ui) / [livekit/agents](https://github.com/livekit/agents) + [agent-starter-react](https://github.com/livekit-examples/agent-starter-react) / [pipecat-ai/voice-ui-kit](https://github.com/pipecat-ai/voice-ui-kit) | 2.5k / 15.5k / 420 | React / WebRTC | 声波可视化、Orb 状态球、低延迟实时语音/摄像头/虚拟人全套前端栈。 |
| **Python 零前端极速 UI** | [gradio-app/gradio](https://github.com/gradio-app/gradio) / [fastrtc/fastrtc](https://github.com/fastrtc/fastrtc) | 44.3k / 活跃 | Python | `Chainlit` 归档后的稳健替代：纯 Python 快速拉起多模态、流式工具与实时语音界面。 |
| **分屏预览 / 全栈模板** | [e2b-dev/fragments](https://github.com/e2b-dev/fragments) / [stackblitz-labs/bolt.diy](https://github.com/stackblitz-labs/bolt.diy) / [miurla/morphic](https://github.com/miurla/morphic) | 6.4k / 20.2k / 9.4k | Next.js / React | 覆盖“沙盒实时预览”“WebContainers 全栈生成 IDE”“Perplexity 式研究搜索引擎”。 |
| **桌面端 / 终端 TUI** | [iOfficeAI/AionUi](https://github.com/iOfficeAI/AionUi) / [vadimdemedes/ink](https://github.com/vadimdemedes/ink) / [charmbracelet/bubbletea](https://github.com/charmbracelet/bubbletea) | 34.7k / 40.4k / 46.1k | Electron/React/Go | 桌面 Cowork 多 Agent 图形前端与 Claude Code/OpenCode 同款高颜值终端 TUI 框架。 |

---

## 九、可观测性、评测与安全护栏（Observability, Evals & Guardrails）

教学生区分“能跑的 Demo”和“可交付的工程”——没有 Trace 和评测，Agent 出错根本无从调试。

| 项目 | Stars | 语言 / 协议 | 难度 | 定位与教学亮点 |
| :--- | :---: | :---: | :---: | :--- |
| [langfuse/langfuse](https://github.com/langfuse/langfuse) | 38.3k | TS · MIT | 🟢 | **开源 LLM/Agent 可观测性第一选择**。全链路 Trace、Token 成本统计、Prompt/Skill 版本管理与在线评测。 |
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | 28.0k | TS · MIT | 🟢 | CLI 驱动的 Prompt/Agent/RAG 自动化评测 + 红队安全漏洞扫描，极易接入 CI。 |
| [comet-ml/opik](https://github.com/comet-ml/opik) | 23.6k | Java/Python · Apache-2.0 | 🟢 | 开源 Agent/RAG 追踪、调试与自动化评测平台，界面直观。 |
| [confident-ai/deepeval](https://github.com/confident-ai/deepeval) | 19.9k | Python · Apache-2.0 | 🟢 | **类似 `pytest` 的 LLM/Agent 单元测试框架**（幻觉检测、工具调用正确率、任务完成率）。 |
| [vibrantlabsai/ragas](https://github.com/vibrantlabsai/ragas) | 16.5k | Python · Apache-2.0 | 🟢 | **RAG 评测事实标准**（忠实度 Faithfulness、相关性、上下文召回率）。 |
| [Arize-ai/phoenix](https://github.com/Arize-ai/phoenix) | 12.6k | Python | 🟢 | 基于 OpenTelemetry 的轻量本地 Trace 调试器，一行代码即可在 Notebook/本地启动。 |
| [traceloop/openllmetry](https://github.com/traceloop/openllmetry) | 7.6k | Python · Apache-2.0 | 🟡 | 基于标准 OpenTelemetry 的无侵入 LLM/Agent 埋点方案。 |
| [guardrails-ai/guardrails](https://github.com/guardrails-ai/guardrails) / [NVIDIA-NeMo/Guardrails](https://github.com/NVIDIA-NeMo/Guardrails) | 7.7k / 7.6k | Python | 🟡 | 输入输出合规校验、防 Prompt 注入、敏感信息脱敏（PII）护栏框架。 |

---

## 十、端到端完整 Agent 参考样板与必读工程指南

适合学生在选题立项阶段 **拆解架构、学习交互、或 Fork 做垂直改造**。

### 10.1 端到端完整标杆项目
| 项目 | Stars | 技术栈 | 典型垂直场景与学习价值 |
| :--- | :---: | :---: | :--- |
| [OpenHands/OpenHands](https://github.com/OpenHands/OpenHands) | 95.0k | Python/TS · MIT | **软件工程 Coding Agent 标杆**（沙盒 + 终端 + 浏览器 + 事件流完整闭环）。 |
| [bytedance/deer-flow](https://github.com/bytedance/deer-flow) | 86.2k | Python/TS · MIT | **字节开源长程 SuperAgent Harness**（深度研究、编码、沙盒、记忆与多 Agent 协作样板）。 |
| [FoundationAgents/OpenManus](https://github.com/FoundationAgents/OpenManus) | 59.1k | Python · MIT | 通用自主 Agent 经典轻量实现，代码清晰，极适合精读 Agent 主循环源码。 |
| [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio) | 54.2k | TypeScript | 桌面端多模型 + MCP + 知识库 + Agent 工作台。 |
| [LibreChat-AI/LibreChat](https://github.com/LibreChat-AI/LibreChat) | 47.9k | TS · MIT | 完整企业级开源聊天/Agent 平台（支持 MCP、Artifacts、多模型）。 |
| [camel-ai/owl](https://github.com/camel-ai/owl) | 20.2k | Python | 多 Agent 协同自动化办公任务标杆（浏览器 + 文档 + 终端工具）。 |
| [Canner/WrenAI](https://github.com/Canner/WrenAI) | 18.5k | Python/TS | **GenBI / Text-to-SQL 数据分析 Agent 标杆**（含语义上下文层，非常适合做垂直行业课题）。 |
| [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) | 14.8k | TS · MIT | 模块化企业级 AI Coworker 自托管工作台（AG-UI + CopilotKit 最佳实践）。 |
| [ItzCrazyKns/Perplexica](https://github.com/ItzCrazyKns/Perplexica) / [miurla/morphic](https://github.com/miurla/morphic) | 活跃 / 9.4k | Next.js · TS | AI 深度研究与 Generative UI 搜索引擎（类 Perplexity）完整参考工程（原 `open_deep_research` 已归档）。 |

### 10.2 必读教学资料与工程方法论仓库
- **[Shubhamsaboo/awesome-llm-apps](https://github.com/Shubhamsaboo/awesome-llm-apps)**（147.0k⭐）：100+ 覆盖 RAG、Agent、Skills、多模态的精简实战案例集，学生找灵感宝库。
- **[humanlayer/12-factor-agents](https://github.com/humanlayer/12-factor-agents)**（27.6k⭐）：**构建可靠生产级 Agent 的 12 条黄金原则**，强烈建议作为课程理论第一课。
- **[NirDiamant/agents-towards-production](https://github.com/NirDiamant/agents-towards-production)**（22.0k⭐）：代码优先的端到端生产级 Agent 工程教程。

---

## 附：推荐给学生的 6 套「AI Coding 黄金组合套餐」

为防止学生“选择困难”或拼出互不兼容的技术栈，可直接提供以下 6 套经过验证的组合：

| 套餐方向 | 推荐技术栈组合 | 适合学生画像 / 课程作品类型 |
| :--- | :--- | :--- |
| **套餐 A：全栈 TypeScript 丝滑版（AI Coding 成功率最高）** | `Next.js` + `Vercel AI SDK` + `Mastra` + `MCP TS SDK` + `pgvector` + `assistant-ui` + `prompt-kit` + `Langfuse` | 前后端同语言、类型安全，Claude Code/Cursor 写起来几乎零胶水代码；适合 **AI SaaS / 智能学习助手 / 效率应用**。 |
| **套餐 B：经典 Python 后端 + 现代前端版** | `LiteLLM` + `LangGraph`（或 `PydanticAI`）+ `FastMCP` + `Qdrant/Chroma` + `Mem0` + `CopilotKit`（或 `assistant-ui` + `AG-UI`）+ `Opik` | 后端同学主力路线，算法/数据处理生态最强；适合 **复杂业务审批流 / 金融投研 / 企业助手**。 |
| **套餐 C：零前端基础极速成型版** | `OpenAI Agents SDK`（或 `Google ADK` / `Agno`）+ `FastMCP` + `MarkItDown` + `Chroma` + `Gradio`（或 `adk-web`） | 偏 AI/数据/非计算机专业学生，专注 Agent 逻辑与工具设计，1 天出可用 Demo。 |
| **套餐 D：深度知识库 / 学术 RAG 专精版** | `MinerU` / `Docling` + `LightRAG`（或 `PageIndex`）+ `LangGraph` + `Ant Design X` + `Ragas` | 适合 **论文精读助手、法律/医疗垂直问答、企业文档智能检索**，可用 `Ragas` 给出量化评测分数。 |
| **套餐 E：深度研究 & 浏览器自动化 Agent 版** | `Agno` / `LangGraph` + `Firecrawl` + `Browser-Use`（或 `Playwright MCP`）+ `E2B` 沙盒 + `morphic` / `e2b-dev/fragments` | 视觉效果最炸裂的展示型大作业：自动联网调研、操作网页、写代码画图表并生成报告。 |
| **套餐 F：多模态 / 语音交互 Agent 版** | `Google GenAI SDK` / `OpenAI Realtime` + `FastMCP` + `Mem0` + `ElevenLabs UI` + `Vercel AI SDK` | 适合 **口语陪练、智能面试官、实时语音导览** 等多模态交互应用。 |

---

## 附：老师带学生用 AI Coding 搭建 Agent 的 4 条避坑指南

1. **先用 SDD（Spec-Driven Development）再写代码**：让学生先装上 `github/spec-kit` 或用 `SKILL.md` 规范，明确定义 **“输入输出契约、Tools/MCP 清单、前后端事件协议（如 AG-UI / SSE）”**，再交由 AI Coding 分模块生成代码。
2. **给编程 Agent 配上 `upstash/context7` MCP**：Agent 框架更新极快（如 LangGraph / Vercel AI SDK / ADK 半年一大变），接入 Context7 让 AI Coding 实时拉取最新文档，能消灭 80% 的过期 API 幻觉。
3. **坚持“最小闭环 + 逐步叠加”**：
   - 第 1 步：纯模型调用 + 结构化输出跑通；
   - 第 2 步：接入 2–3 个真实 MCP Tool（先用 `mcp/inspector` 测通）；
   - 第 3 步：接上前端流式展示（区分文本、Thinking、Tool Call）；
   - 第 4 步：再加 RAG / Memory / HITL 审批 / Langfuse 监控。
4. **用 Trace + Eval 做课程答辩评分项**：要求学生接入 `Langfuse` 或 `Arize Phoenix` 展示真实调用链，并用 `DeepEval` / `Promptfoo` / `Ragas` 跑一组 10~20 题的测试集，让项目真正达到工程级标准。

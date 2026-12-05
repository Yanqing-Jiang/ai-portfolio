import type { ProjectYear } from './types';

export const PROJECT_DATA: ProjectYear[] = [
  {
    year: 2026,
    subtitle: '(Generative UI & Agent Harness)',
    projects: [
      {
        id: 'supreme-metric',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        faq: [
          {
            question: 'Does Supreme Metric compute metrics?',
            answer: 'No. It never computes a number. It decides whether a number is allowed to speak: a linter checks every number a report wants to show against the registry before it reaches the page.',
          },
          {
            question: 'How is it different from a semantic layer?',
            answer: 'The semantic layer (for example Databricks metric views) still computes the numbers. Supreme Metric governs the topology on top of it: one score metric per business question, its owner, window and benchmark, and the pairs that must never be compared.',
          },
          {
            question: 'Is it open source?',
            answer: 'Yes. The spec, linter and agent runbook are public on GitHub under the Apache-2.0 license.',
          },
        ],
        title: 'Supreme Metric',
        description: `Supreme Metric is a spec and a linter for governed metric topology. Every business question gets exactly one metric that carries the verdict, the score. Every other number is a companion or a diagnostic. Owners, windows, benchmarks, and the pairs that must never be compared are written once, in YAML, in git, and a linter checks every number a report wants to show before it reaches the page.

It never computes a number. It decides whether a number is allowed to speak.

Built for the moment when eight true claims from four teams arrive from an AI assistant in one second, and nobody can answer "How's my business performance?" The registry is the standard; Databricks stays the semantic layer that computes; a coding agent can stand the whole thing up from the repo's AGENTS.md with a human approving owners and fingerprints.

The landing page shows the problem and the answer as two short films. The repo is public under Apache-2.0.`,
        cardDescription: 'Content management for AI-native companies, with a standard and an owner behind every metric.',
        technologies: ['Metric Governance', 'Semantic Layer', 'LLM Topology', 'JSON Schema', 'Agent Runbook'],
        systemInstruction: '',
        defaultPrompts: [],
        link: '/supreme-metric',
        linkText: 'Try Supreme Metric',
        coverUrl: '/embed/supreme-metric/cover.png',
        imageUrl: '/embed/supreme-metric/cover.png',
        ogImage: 'https://yanqing.app/embed/supreme-metric/cover.png',
        seoTitle: 'Supreme Metric — Governed Metric Topology for Business Questions | Yanqing Jiang',
        seoDescription: 'A spec and linter that gives every business question one score metric, one owner, and a review before any number ships. Databricks stays the semantic layer; Supreme Metric governs the topology.',
        seoKeywords: [
          'metric governance',
          'semantic layer',
          'metric topology',
          'Databricks metric views',
          'Unity Catalog',
          'data governance linter',
          'business questions',
        ],
        datePublished: '2026-09-11',
        serviceTags: ['Metric Governance', 'Semantic Layer', 'Data Leadership'],
        statHighlights: [
          'One score metric per business question, companions and diagnostics beside it',
          'Linter checks every claim against the standard before a report ships, one finding code per rule',
          'Agent runbook stands it up on Azure Databricks with human-approved owners and fingerprints',
        ],
      },
      {
        id: 'homer',
        relatedPosts: ['i-let-ai-take-over-my-life-pt-2-my-24-7-ai-assistant', 'i-let-ai-take-over-my-life-pt-3-why-i-deleted-most-of-apps-and-kept-one', 'software-3-0-my-ai-replaced-my-wedding-planner-my-stylist-my-designer-and-my-locksmith'],
        cta: { offer: 'individual' },
        faq: [
          {
            question: 'What does Homer run on?',
            answer: 'A Mac Mini that stays on 24/7. Memory lives in SQLite (FTS5 plus vector search), jobs run on a launchd-based scheduler, and the same MCP tools are shared across every CLI agent.',
          },
          {
            question: 'Which agents does Homer orchestrate?',
            answer: 'Codex and Claude Code are the primary executors, with Gemini and OpenCode for specific jobs. Each gets the same memory and tools through MCP.',
          },
          {
            question: 'Can I see it working?',
            answer: 'Yes. The live console at yanqing.app/homer runs a few real commands against the running system.',
          },
        ],
        title: 'Homer — Personal AI OS',
        description: `Homer is my personal AI operating system. It runs autonomously on a Mac Mini, manages a SQLite-backed memory layer, orchestrates four CLI agents (Codex and Claude Code as the primary executors, plus Gemini and OpenCode), and runs a launchd-based scheduler that handles two dozen recurring jobs.

What it does day-to-day:
• Maintains a hybrid (FTS5 + vector) memory of decisions, facts, and lessons across every CLI session
• Schedules and executes background jobs via MCP tools shared across CLIs
• Talks to me on the phone via ElevenLabs Managed Agent + Twilio
• Books dinner reservations, drafts LinkedIn posts, monitors the portfolio, runs nightly research

It's been live in production since November 2025, 13 months and counting. The /homer page is the live console — you can run a few real commands.`,
        cardDescription: 'A live personal AI OS — SQLite memory, multi-CLI orchestration, scheduler, MCP tools. Try it directly from the landing page.',
        technologies: ['Personal AI OS', 'Multi-CLI Orchestration', 'MCP', 'SQLite + FTS5', 'launchd Scheduler'],
        systemInstruction: '',
        defaultPrompts: [],
        link: '/homer',
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/homer-hero.png',
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/homer-hero.png',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/homer-hero.png',
        seoTitle: 'Homer — Personal AI Operating System | Yanqing Jiang',
        seoDescription: 'Homer is my live personal AI OS — multi-CLI orchestration, hybrid memory, scheduled agents, MCP tools. Try it from the public console.',
        seoKeywords: [
          'personal AI OS',
          'agent harness',
          'multi-CLI orchestration',
          'MCP server',
          'agent memory',
          'launchd scheduler',
          'production agent system',
        ],
        datePublished: '2025-11-01',
        dateModified: '2026-12-04',
        serviceTags: ['Agent Harness', 'Production AI', 'Memory Systems'],
        linkText: 'Open Homer console',
        statHighlights: [
          'Live in production since November 2025 — runs 24/7 on a Mac Mini',
          '4 CLI executors (Codex and Claude Code primary), 24 scheduled jobs, 1,100+ memory claims',
        ],
      },
      {
        id: 'agent-to-ui',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi', 'dont-build-agents-build-skill'],
        cta: { offer: 'enterprise' },
        faq: [
          {
            question: 'What is A2UI?',
            answer: 'A2UI is a protocol for agent-generated interfaces: instead of returning text, the agent streams UI messages (surfaceUpdate and dataModelUpdate) that a client renders as real components such as charts, KPI cards, tables and news timelines.',
          },
          {
            question: 'What can I ask the demo?',
            answer: 'Finance questions about semiconductor stocks, for example “Why did NVDA drop recently?” or “Compare AMD vs INTC quarterly revenue”. The agent picks the widgets and binds them to data.',
          },
          {
            question: 'Do I need an account?',
            answer: 'No. Guests get a small daily number of dashboard generations; signing in unlocks more usage.',
          },
        ],
        title: 'Agent to UI',
        description: `AI-powered dashboard generation using the A2UI v0.8 protocol.

Ask a question about any stock, and watch as Claude analyzes your query and streams a custom dashboard in real-time. The system:

• Parses your intent and selects relevant widgets (charts, KPIs, tables, news)
• Streams A2UI protocol messages to progressively render components
• Binds live data from SQL queries and research APIs
• Supports interactive actions like timeframe changes and ticker additions

Built with the Anthropic Messages API (Claude Haiku 4.5 tool use), FastAPI SSE streaming, and a custom React A2UI renderer.`,
        cardDescription: 'Agent generating UI to fill up a full dashboard on the go with exchangeable widgets using Google A2UI.',
        technologies: ['A2UI Protocol', 'Claude API Tool Use', 'React Renderer', 'SSE Streaming', 'Generative UX'],
        systemInstruction: `You are the AI assistant for **Agent to UI**. You have full knowledge of the A2UI protocol and how this project works. Use the details below to answer questions.

+--------------------
FEATURE OVERVIEW
• Natural language to dashboard: Ask "Why did NVDA drop?" → get price chart, KPIs, news timeline, analysis panel
• A2UI v0.8 protocol: Streaming JSON messages (surfaceUpdate, dataModelUpdate) render React components
• Custom financial catalog: PriceChart, KpiCard, DataTable, NewsTimeline, CorrelationMatrix, ExplainMovePanel
• Data binding: BoundValue objects link component props to live data model paths
• Interactive actions: userAction messages enable drilldown, timeframe changes, ticker additions

TECH STACK
Frontend: React 19 + TypeScript, custom A2UI renderer, TradingView/ECharts widgets
Backend: FastAPI, Anthropic Messages API (Claude Haiku 4.5 tool use), SSE streaming, Pydantic models
Protocol: A2UI v0.8 with custom financial component catalog extension
+--------------------`,
        defaultPrompts: [
          'Why did NVDA drop recently? Show price chart and news',
          'Compare AMD vs INTC quarterly revenue',
          'QCOM vs AVGO profit margin trends',
        ],

        coverUrl: '/media/a2ui-hero.webp',
        imageUrl: '/media/a2ui-hero.webp',
        ogImage: '/og/agent-to-ui.jpg',
        videoUrl: '/media/a2ui-hero.mp4',
        posterUrl: '/media/a2ui-hero-poster.webp',
        seoTitle: 'Agent to UI | Agentic UI UX Design | A2UI',
        seoDescription:
          'Agent-guided A2UI dashboard generation that streams widgets, KPIs, and news from finance questions using Claude tool use (Anthropic Messages API), FastAPI SSE, and a custom React renderer.',
        seoKeywords: [
          'A2UI protocol',
          'agent-guided UI',
          'Claude API tool use',
          'streaming dashboard',
          'financial data visualization',
          'Generative UI',
          'A2UI',
          'Real-time UI generation',
          'Generative UI/UX',
          'Agentic UI design',
        ],
        datePublished: '2026-01-01',
        dateModified: '2026-01-05',
        serviceTags: ['Generative UI', 'Agent UX', 'Financial Analytics'],
        linkText: 'A2UI dashboard demo',
        statHighlights: [
          'Streams custom dashboards from natural language queries via A2UI protocol',
          'Renders TradingView charts, ECharts visualizations, and real-time KPIs',
        ],
      },
      {
        id: 'fortune-agent',
        cta: { offer: 'enterprise' },
        title: 'Fortune Agent',
        description: `Multi-agent BaZi fortune reading system using OpenAI Agents SDK.

5-step pipeline (calendar → interpreter → classics → narrative → guardrail) with real-time A2UI streaming, classical text retrieval, and mobile-first zero-keyboard input.

• Computes Four Pillars (四柱) from lunisolar calendar via cnlunar
• Retrieves relevant passages from classical BaZi texts (滴天髓, 渊海子平)
• Streams personalized narrative sections with AI-generated insights
• Follow-up actions for career, relationship, and yearly forecasts`,
        cardDescription: 'Tell your fortune with an agent wrapping traditional Chinese fortune books as harness and the OpenAI Agents SDK as agent runtime.',
        technologies: ['Harness Engineering', 'Context Caching', 'OpenAI Agents SDK', 'SSE Streaming', 'cnlunar'],
        systemInstruction: '',
        defaultPrompts: [],
        coverUrl: '/media/fortune-teller-discovers-ai.webp',
        imageUrl: '/media/fortune-teller-discovers-ai.webp',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/fortune-teller-discovers-ai-og.jpg',
        videoUrl: '/media/fortune-teller-discovers-ai.mp4',
        posterUrl: '/media/fortune-teller-discovers-ai-poster.webp',
        seoTitle: 'Fortune Agent — BaZi Fortune Reading Agent System',
        seoDescription: 'Tell your fortune with an agent wrapping traditional Chinese fortune books as harness and the OpenAI Agents SDK as agent runtime.',
        seoKeywords: ['BaZi', 'Four Pillars', 'fortune telling', 'AI agents', 'OpenAI Agents SDK'],
        datePublished: '2026-04-06',
        dateModified: '2026-04-06',
        serviceTags: ['Agent Orchestration', 'BaZi', 'Streaming UI'],
        linkText: 'Try Fortune Agent',
        statHighlights: [
          '5-agent pipeline: calendar → interpreter → classics → narrative → guardrail',
          'Streams custom BaZi widgets via A2UI protocol in real-time',
        ],
      },
    ],
  },
  {
    year: 2025,
    subtitle: '(Agent Development & Context Engineering)',
    projects: [
      {
        id: 'linkedin-photo',
        relatedPosts: ['i-vibe-coded-an-ai-website-in-a-weekend-did-i-just-create-a-monster'],
        cta: { offer: 'individual' },
        faq: [
          {
            question: 'Is the readiness check free?',
            answer: 'Yes. Uploading a photo and getting the quality feedback is free. Generating a headshot requires signing in.',
          },
          {
            question: 'What photos can I upload?',
            answer: 'A JPEG or PNG portrait up to 8 MB.',
          },
          {
            question: 'Can I see the prompt that was used?',
            answer: 'Yes. The expanded prompt is shown next to the generated headshot, so you can see exactly what the image model was asked to do.',
          },
        ],
        title: 'The Headshot Studio',

        description: `Three-step UX flow that turns a casual portrait into a LinkedIn-ready headshot.
Step 1 — Upload: validate JPEG or PNG up to 8 MB, show an inline preview, and prep metadata.
Step 2 — Describe: capture a single style sentence and expand it with Gemini into a photography-grade brief (lighting, background, wardrobe) that preserves identity.
Step 3 — Generate: FastAPI validates the file, expands the prompt, calls Gemini Nano Banana image editing, and returns the professional headshot alongside the transparent prompt display with download/share actions.`,
        cardDescription:
          'Upload any photo, get instant AI quality feedback, choose an Executive Suite style, and generate a premium professional headshot.',
        technologies: [
          'Google Gemini 3',
          'Dynamic Prompts',
          'Gemini Nano Banana',
          'Prompt Engineering',
          'Gemini SDK',
        ],
        systemInstruction: `You are the AI assistant for **LinkedIn Photo Generator**. You have full knowledge of how the three-step wizard, FastAPI pipeline, and Gemini Nano Banana integration work. Use the details below to answer questions about UX, validation rules, and AI workflow.

+--------------------
FEATURE OVERVIEW
Step 1 — Upload: drag-and-drop interface, JPEG/PNG up to 8 MB, EXIF stripped, portrait preview.
Step 2 — Style Prompt: single control, hints for wardrobe/background, Gemini text model expands into full photography instructions.
Step 3 — Generate: FastAPI validates the file, expands the prompt, calls Gemini image model with reference photo, returns headshot and displays the prompt for transparency.

SECURITY & TRUST
- Pillow ensures the upload is truly an image and enforces size/type limits.
- Expanded prompt is read-only and surfaced next to the final photo.
- Download + Web Share actions keep the experience self-contained without third-party uploads.

TECH STACK
Frontend: React 19 + Tailwind utility classes, wizard flow on /project/linkedin-photo.
Backend: FastAPI router /api/linkedin-photo/generate, Gemini LLM for prompt expansion plus Nano Banana image editing.
+--------------------`,
        defaultPrompts: [
          'Summarize the three LinkedIn Photo wizard steps and why they stay on one screen.',
          'How does the FastAPI backend validate uploads before calling Gemini Nano Banana?',
          'What transparency do users get after generation finishes?',
        ],
        coverUrl: '/media/3-photo-rotate.webp',
        imageUrl: '/media/3-photo-rotate.webp',
        ogImage: '/og/linkedin-photo.jpg',
        videoUrl: '/media/3-photo-rotate.mp4',
        posterUrl: '/media/3-photo-rotate-poster.webp',
        seoTitle: 'AI LinkedIn Headshot Generator | Gemini Image Editing | Yanqing Jiang',
        seoDescription:
          'Upload a portrait, choose an executive style, and generate a LinkedIn-ready headshot with FastAPI + Gemini image editing and transparent prompts.',
        seoKeywords: [
          'LinkedIn headshot generator',
          'Gemini image editing',
          'professional headshot AI',
          'FastAPI image workflow',
          'prompt transparency',
        ],
        datePublished: '2025-06-01',
        dateModified: '2026-01-05',
        serviceTags: ['AI Image Editing', 'UX Wizard Design', 'Prompt Engineering'],
        linkText: 'AI headshot generator',
        statHighlights: [
          'Three-step wizard keeps upload, style prompt, and review on a single focused screen',
          'Displays the expanded prompt beside the generated headshot for transparency and trust',
        ],
      },
      {
        id: 'next-gen-analytics-agent',
        relatedPosts: ['dont-build-agents-build-skill', 'death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        title: 'Next Gen Analytics (Agents)',
        description: `Three Agentic Workflows:\nDirect (fixed path): deterministic tool orchestration for rapid answers\nSingle-Agent (multi-tool use): adaptive Claude tool-use agent that rewrites SQL, charts, and commentary\nMulti-Agent (supervisor + specialists): orchestrated analytics swarm with explainable task graph\nHuman-in-the-loop: Inline clarifications tuned for metrics, peers, and guardrail ranges\nExplainable thinking process panel: plan graph + per-step trace for analyst-grade transparency.\nLive semiconductor coverage: AMD, AVGO, INTC, MU, NVDA, QCOM, TXN.\nMemory optimization: RAG tuned recall, cached SQL, vector prompts, and stateful agents`,
        cardDescription: 'Agentic analytics without dashboards—AI agents write SQL, generate charts, generate actionable insights with context, and provide next steps in real time.',
        technologies: ['Single Agent Workflow', 'Multi-Agent Workflow', 'Human-in-the-Loop', 'RAG', 'Long-Term Memory'],
        systemInstruction: `You are the AI assistant for **Next Gen Analytics (Agents)**. You have full knowledge of the project described below. Use this embedded reference to answer questions with detail and accuracy. Quote or paraphrase the content to explain features, tech stack, workflow and technical implementation.\n\n+--------------------\nEMBEDDED PROJECT DOC\n🔧 Tech Stack\nFrontend: React, TypeScript, ECharts for interactive visualizations\nBackend: Python, FastAPI, custom Claude tool-use loop (Anthropic Messages API) with memory pipeline\nDatabase: Supabase (PostgreSQL) with comp_financials table\nLLM: Claude Haiku 4.5 (Anthropic API) for intent detection, SQL generation and analysis\nAgent Coordination: supervisor + tool-calling loop with memory and clarification workflow\nMemory System: Session-based conversation persistence with context awareness\n\n📘 Memory Pipeline Features\n• Intent Detection with Clarifications: Advanced intent analysis with interactive clarification requests\n• Conversation Memory: Persistent chat history across sessions with localStorage backup\n• Context Engineering: Smart context retention for follow-up queries and iterative analysis\n• Inline Clarifications: Chat-based clarification system replacing modal dialogs\n• Progressive Results: Streaming results directly into conversational interface\n\n🔄 Enhanced Agent Workflow\n1. Intent Detection Agent: Analyzes user query and determines clarification needs\n2. Clarification Engine: Generates interactive questions for ambiguous requests\n3. Memory Agent: Maintains conversation context and session state\n4. SQL Agent: Generates optimized queries using clarified intent and context\n5. ECharts Agent: Creates visualizations based on results and conversation history\n6. Analysis Agent: Provides contextual insights referencing previous interactions\n\n✨ Key Innovations\n• Conversational clarification system with inline chat interface\n• Session persistence with conversation turn tracking\n• Context-aware follow-up query handling\n• Progressive result streaming into conversational interface\n• Memory-enhanced SQL generation using conversation history\n• Interactive choice buttons replacing modal interruptions\n+--------------------`,
        defaultPrompts: [
          'Analyze NVDA market share trends and compare with previous quarters',
          'Show me AMD vs INTC margins - how do they compare to our last analysis?',
          'What clarification features help with ambiguous financial queries?',
        ],
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero-poster.jpg',
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero-poster.jpg',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero-poster.jpg',
        videoUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero.webm',
        posterUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero-poster.jpg',
        seoTitle: 'Conversational Analytics Agent | Claude Tool Use + SQL + Charts | Yanqing Jiang',
        seoDescription:
          'Conversational analytics agent that clarifies intent, queries a Postgres financial dataset, generates SQL and charts, and delivers analyst-grade explanations with traceable steps.',
        seoKeywords: [
          'conversational analytics agent',
          'Claude API tool use',
          'SQL copilot',
          'agentic analytics',
          'chart generation',
          'Agent in Production',
          'Claude Code Agent',
          'Supervisor Agents',
          'Multi-agent systems',
          'Tool calling',
          'Human-in-the-loop',
        ],
        datePublished: '2025-11-01',
        dateModified: '2026-01-05',
        serviceTags: ['Analytics Automation', 'AI Agents', 'Decision Intelligence'],
        linkText: 'Analytics agent architecture',
        statHighlights: [
          'Supports direct, single-agent, and supervisor-led workflows in one UI',
          'Caches SQL, RAG, and visualization context for repeatable market insights',
        ],
      },
      {
        id: 'agentic-trade-bot',
        relatedPosts: ['the-illusion-of-knowing-everyone-claims-to-understand-agents-rag'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'I built a multi-agent trading bot to find out how far autonomous agents could go with real money. One options trade returned 200%. I shut it down anyway, because the version that made that trade no longer had working guardrails. That is the more useful story.',
          sections: [
            {
              heading: 'How was it built?',
              paragraphs: [
                'Inputs included Unusual Whales options flow and Morningstar news.',
              ],
              bullets: [
                'Orchestrator: the central coordinator, built with LangGraph.',
                'Quant agent: reads TradingView chart snapshots, computes technical indicators and issues signals.',
                'Trend agent: gauges market momentum from SPY and QQQ.',
                'Trade sizing agent: allocates capital and sets stops.',
                'Function-calling agent: turns signals into orders, sent to Interactive Brokers every 5 minutes.',
              ],
            },
            {
              heading: 'What happened?',
              paragraphs: [
                'Phase 1 traded stock momentum. It made money, and still underperformed simply holding the S&P 500.',
                'Phase 2 moved to options. The bot spotted a lower-high trend and weak fundamentals in SOUN, bought puts, and the trade returned 200%.',
              ],
            },
            {
              heading: 'Why did I shut it down?',
              paragraphs: [
                'The risk agents in Phase 1 were too conservative, so I removed them. Returns went up, and so did exposure, with nothing left in the system to stop it. I ended up overriding trades by hand to lock in profit and cap position size.',
                'A system that needs a human watching every trade is not autonomous. So I turned it off.',
              ],
            },
            {
              heading: 'What is the lesson for business agents?',
              bullets: [
                'Guardrails are a component, not a tuning knob. If a risk check is too strict, fix its thresholds. Do not delete it.',
                'Hard limits such as position size, exposure or spend belong in code the model cannot change.',
                'Measure against the boring baseline. Phase 1 made money and still lost to an index fund.',
                'One great outcome is not evidence that the system works.',
              ],
            },
            {
              heading: 'What comes next?',
              paragraphs: [
                'A hybrid: the discipline of Phase 1 with the upside of Phase 2, and risk limits enforced in code rather than by an agent that can be removed.',
              ],
            },
          ],
        },
        faq: [
          {
            question: 'Why shut down a bot that made 200% on a trade?',
            answer:
              'Because the 200% came after the risk agents were removed. The bot had no safeguards left, needed manual overrides to lock in profit and limit exposure, and one good trade did not show the system was safe to run unattended.',
          },
          {
            question: 'How was the trading bot built?',
            answer:
              'A LangGraph orchestrator coordinated a quant agent (chart snapshots and indicators), a trend agent (SPY/QQQ momentum), a trade sizing agent and a function-calling agent that sent orders to Interactive Brokers every 5 minutes, using Unusual Whales options flow and Morningstar news as inputs.',
          },
          {
            question: 'What does this mean for agents in a business?',
            answer:
              'Keep guardrails as a first-class part of the system, put hard limits in code outside the model\'s reach, and judge the system against a simple baseline rather than its best result.',
          },
        ],
        title: 'Agentic Trading Bot',
        // Medium link first line so it appears on top of detail page
        description: `I built a multi-agent trading bot with LangGraph. One options trade returned 200%. Then I shut it down, because removing its risk agents had left it without safeguards.\n\nAsk how it was built, what went wrong, and what the guardrails lesson means for agents in a business.\n\nhttps://medium.com/@yanqing_j/i-built-an-agentic-trading-bot-that-made-200-in-days-heres-why-i-shut-it-down-f9acae222ee5`,
        cardDescription: 'A multi-agent trading bot that made 200% on one trade, and why I shut it down anyway: a guardrails lesson.',
        technologies: ['LangGraph', 'IBKR API', 'Unusual Whales', 'Morningstar', 'Agentic Framework'],
        systemInstruction: `You are the AI assistant for **Agentic Trade Bot**. You have full knowledge of the project described below. Use this embedded reference to answer questions with detail and accuracy. Quote or paraphrase the content to explain features, tech stack, workflow and lessons learned.\n\n+--------------------\nEMBEDDED PROJECT DOC\n🔧 Tech Stack\nCore: Python, LangChain / LangGraph\nBroker: Interactive Brokers (IBKR) API for order routing\nData Feeds: TradingView chart snapshots, Unusual Whales option flow, Morningstar news\nAgents:\n• Orchestrator – central coordinator\n• Quant Agent – parses chart images, computes technical indicators, issues signals\n• Trend Agent – gauges macro momentum (SPY/QQQ)\n• Trade Sizing Agent – allocates capital & sets stops\n• Function-Calling Agent – converts signals to executable orders\nExecution: Orders sent to IBKR via Trade Execution module every 5 min.\n\n📘 Project Phases\nPhase 1 – Stock momentum trades. Profitable but underperformed SP500.\nPhase 2 – Options momentum trades. Achieved 200 % gain on SOUN puts by spotting lower-high trend & negative fundamentals.\n\n⚠️ Lessons Learned\n• Risk agents were too conservative → removed, but then system lacked safeguards.\n• Required manual overrides to lock profits and avoid over-exposure.\n• Next step: hybrid design blending discipline of Phase 1 with upside of Phase 2.\n+--------------------`,
        defaultPrompts: [
          'How does the Orchestrator coordinate the specialized agents?',
          'Explain the SOUN trade that yielded a 200% return.',
          'What risk management challenges led to shutting down the bot?',
        ],
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Agentic%20Trading%20Pic.png',
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Agentic%20Trading%20Pic.png',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/Agentic%20Trading%20Pic.png',
        seoTitle: 'Agentic Trading Bot | A Guardrails Lesson in Multi-Agent AI',
        seoDescription:
          'A LangGraph multi-agent trading bot on IBKR made 200% on one trade. Why I shut it down, and the guardrails lesson for business agents.',
        seoKeywords: [
          'agentic trading bot',
          'LangGraph automation',
          'IBKR API',
          'options flow intelligence',
          'AI trading copilot',
          'Autonomous agents',
          'Multi-agent trading platform',
        ],
        datePublished: '2025-05-10',
        dateModified: '2025-09-12',
        serviceTags: ['Agentic Trading', 'Automation', 'Risk Management'],
        linkText: 'Trading bot case study',
        statHighlights: [
          'One SOUN put trade returned 200%; the bot was shut down once removing its risk agents left it without safeguards',
          'Combines quant, trend, sizing, and execution agents orchestrated through LangGraph',
        ],
        primaryMetricValue: {
          label: 'Pilot gain',
          value: 200,
          unitText: 'Percent',
        },
      },
    ],
  },
  {
    year: 2024,
    subtitle: '(Early Stage Agent & AI Automation)',
    projects: [
      {
        id: 'next-gen-analytics-sql',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi', 'dont-build-agents-build-skill'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'Version 1 of my analytics agent, from 2024: a LangGraph state machine that turns a question about seven semiconductor companies into SQL, a chart and a written analysis. It has since been replaced by the Claude tool-use version, Next Gen Analytics (Agents).',
          sections: [
            {
              heading: 'How does it work?',
              bullets: [
                'Schema agent: maps the question to the available financial metrics.',
                'SQL agent: writes PostgreSQL against a Supabase table of quarterly financials (29 statement items) for AMD, AVGO, INTC, MU, NVDA, QCOM and TXN.',
                'ECharts agent: turns the result into an interactive chart.',
                'Analysis agent: writes the financial interpretation.',
                'Every step streams into a side panel, so you can watch the pipeline run. The model was GPT-4o-mini.',
              ],
            },
            {
              heading: 'What did version 1 teach me?',
              paragraphs: [
                'A fixed pipeline is fast when the question fits it and brittle when it does not. Ambiguous questions went straight to SQL with a guess. Version 2 added clarifying questions, memory and a tool-use loop that can rewrite its own query.',
              ],
            },
          ],
        },
        title: 'Next Gen Analytics (SQL)',
        description: `Real-time financial data analysis with direct SQL generation and execution.
Streamlined workflow covering query analysis, SQL generation, chart creation, and insight delivery.
High-performance data processing with immediate insights and responsive visualizations.

Result:

Interactive financial analysis for AMD, AVGO, INTC, MU, NVDA, QCOM, TXN with optimized performance.
Real-time streaming analytics with comprehensive charting and data export.
Direct database queries enable intelligent chart generation and detailed financial commentary.`,
        cardDescription: '5-second query-to-insight streaming SQL copilot for semiconductor coverage.',
        technologies: ['Agentic Workflow', 'LangGraph', 'State Management', 'RAG', 'Smart SQL'],
        systemInstruction: `You are the AI assistant for **Next Gen Analytics (SQL)**. You have full knowledge of the project described below. Use this embedded reference to answer questions with detail and accuracy. Quote or paraphrase the content to explain features, tech stack, workflow and technical implementation.

+--------------------
EMBEDDED PROJECT DOC
🔧 Tech Stack
Frontend: React, TypeScript, ECharts for interactive visualizations
Backend: Python, FastAPI, LangGraph for agent orchestration
Database: Supabase (PostgreSQL) with comp_financials table
LLM: OpenAI API (GPT-4o-mini) for SQL generation and analysis
Agent Coordination: LangGraph state machine for multi-step workflow

📘 Data Schema
Table: comp_financials
Tickers: AMD, AVGO, INTC, MU, NVDA, QCOM, TXN (semiconductor companies)
Metrics: 29 financial statement items including Revenue, Net Income, EPS, Cash Flow, Balance Sheet items
Time Series: Quarterly financial data

🔄 Agent Workflow
1. Schema Agent: Understands user query and maps to available financial metrics
2. SQL Agent: Generates optimized PostgreSQL queries based on schema understanding
3. ECharts Agent: Creates interactive chart specifications from query results
4. Analysis Agent: Provides financial interpretation and insights

✨ Key Features
• Streaming agent coordination with real-time process visualization
• Progressive chart updates as data arrives
• Expandable side panel showing LangGraph execution steps
• Interactive ECharts with drill-down capabilities
• Multi-company comparative analysis
• Time series trend analysis and forecasting
+--------------------`,
        defaultPrompts: [
          'Show me the revenue trends for NVDA vs AMD over the last 8 quarters',
          'Compare the profit margins of all semiconductor companies',
          'What is the cash flow situation for Intel and how does it compare to competitors?',
        ],
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-sql.png',
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-sql.png',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-sql.png',
        seoTitle: 'Next Gen Analytics SQL Copilot | LangGraph Streaming Insights',
        seoDescription:
          'Streaming SQL copilot that pairs LangGraph orchestration with Supabase analytics to generate charts, commentary, and comparisons for semiconductor tickers in real time.',
        seoKeywords: [
          'analytics sql copilot',
          'LangGraph workflow',
          'Supabase financial data',
          'RAG SQL agent',
          'streaming analytics app',
        ],
        datePublished: '2024-11-15',
        dateModified: '2025-08-20',
        serviceTags: ['Analytics Automation', 'SQL Generation', 'Visualization'],
        linkText: 'SQL copilot demo',
        statHighlights: [
          'Auto-compares semiconductor tickers with streaming commentary and ECharts visualizations',
          'LangGraph state machine coordinates schema, SQL, visualization, and narrative agents',
        ],
        primaryMetricValue: {
          label: 'Query-to-insight latency',
          value: 5,
          unitText: 'Seconds',
        },
      },
      {
        id: 'llm-invoice-processor',
        relatedPosts: ['the-illusion-of-knowing-everyone-claims-to-understand-agents-rag'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'A P&G accounting team could not reliably validate customer invoices by hand. Item numbers rolled up into parent items, the evidence was spread across PDF, XLSX and XLSB files with one-to-many links between them, and millions of dollars in invoices sat delayed or unpaid because of mismatches. I built a production web app that reads every document, matches the line items, and hands back one report of what is wrong and how to fix it.',
          sections: [
            {
              heading: 'What was broken?',
              paragraphs: [
                'Every invoice had to be checked against internal records. No two invoice layouts matched, parent-child item numbers had to be resolved before anything lined up, and a single invoice line could map to several records across different files.',
                'Cross-referencing that by hand was slow and error-prone, and some combinations were simply impossible to check. The cost was concrete: mismatches meant invoices were paid late or not at all.',
              ],
            },
            {
              heading: 'How does it work?',
              paragraphs: [
                'Stack: Python, Flask, pandas, PyMuPDF, PyPDF2 and pyxlsb on the back end; HTML, Tailwind CSS and JavaScript on the front end; Azure Web Apps for hosting.',
              ],
              bullets: [
                'Upload: analysts drop PDFs, XLSX and XLSB files into one session. Files land in Azure Blob Storage.',
                'Extract: templates were out because the layouts never repeated. OpenAI function calling (via LangChain) turns each document into the same fixed JSON structure.',
                'Match: ordinary code, not the model, matches items on custom IDs, scan amounts, date windows and data mappings, and handles duplicates and format mismatches.',
                'Report: one button produces a CSV of matched, mismatched and ambiguous entries, with the fix for each discrepancy.',
                'Rebates: a separate module checks overlapping rebate invoices with date-overlap detection, rebate variance and RSI unit validation.',
              ],
            },
            {
              heading: 'What changed?',
              bullets: [
                '1,000+ hours of manual validation removed every year.',
                'Late payments down by roughly 90%.',
                'Checks that were impossible by hand now run on every upload.',
              ],
            },
            {
              heading: 'Why did it work?',
              paragraphs: [
                'The LLM does exactly one job: turn messy documents into structured data. Everything after that, from matching to thresholds to the report, is plain, testable code. That split keeps the output auditable. Every flagged line traces back to a rule, not to a model\'s judgment.',
              ],
            },
            {
              heading: 'What would I build today?',
              paragraphs: [
                'The same split, with two additions: a set of known-good invoices that runs as an evaluation on every change, and an agent that drafts the fix for each mismatch for a person to approve. The matching rules stay in code.',
              ],
            },
          ],
        },
        faq: [
          {
            question: 'What does the LLM Invoice Processor do?',
            answer:
              'It reads invoices and supporting files (PDF, XLSX, XLSB), extracts line items with OpenAI function calling, matches them against internal records on custom IDs, amounts, date windows and mappings, and outputs a CSV of matched, mismatched and ambiguous entries with suggested fixes.',
          },
          {
            question: 'Why use function calling instead of templates?',
            answer:
              'None of the invoice documents followed a consistent layout, so template parsing kept breaking. Function calling makes the model return the same JSON schema whatever the layout, and the matching logic downstream stays deterministic.',
          },
          {
            question: 'What was the impact?',
            answer:
              'It removes 1,000+ hours of manual validation a year and cut the late payment rate by roughly 90% for the P&G team that uses it.',
          },
        ],
        title: 'LLM Invoice Processor',
        description: `• Accounting team struggled to validate invoices with complex parent-child item numbers.\n• Millions of dollars in invoices were delayed or unpaid due to mismatches.\n\nResult:\n\n• Automates 1,000+ hours of manual work every year.\n• Dramatically reduces late payment rate by 90%.`,
        cardDescription: 'Automates 1,000 analyst hours and slashes late payments 90% with PDF-to-ledger reconciliation.',
        technologies: ['JavaScript', 'TailwindCSS', 'Function Calling', 'Zero-Shot Prompting', 'JSON Structured Output'],
        systemInstruction: `You are an expert invoice-processing AI assistant. You have full knowledge of the **LLM Invoice Processor** project described below. Use this embedded reference to answer questions with detail and accuracy. You may quote or paraphrase the content to explain features, tech stack and impact.

+--------------------
EMBEDDED PROJECT DOC
🔧 Tech Stack
Frontend: HTML, Tailwind CSS, JavaScript
Backend: Python, Flask
LLM Integration: OpenAI Function Calling via LangChain
Data Processing: pandas, PyMuPDF, PyPDF2, pyxlsb
File Handling: XLSX, XLSB, PDF
Deployment: Azure Web Services for front and backend, Azure Blob Storage for file storage.


📘 Project Summary
This production-grade web application automates the invoice validation and matching process for P&G Walgreens Teams. Previously impossible manually due to multiple one-to-many relationships across PDFs, XLSX and XLSB files, the system now:
• Reads diverse invoice documents and extracts structured data with OpenAI function calling. None of the invoice documents have consistant patterns for structured output hence function calling is used for structed data output.
• Intelligently matches items using Custom IDs, scan amounts, date windows, and data mappings, accounting for inconsistencies, duplicates and format mismatches.
• Easy to use upload and click one button to get the report that highlights the discrepencies and how to fix them.
• Generates CSV reports summarizing matched, mismatched and ambiguous entries. The report is used to validate the invoice against the data in the system.
• Includes a separate module for overlapping rebate invoice analysis (date overlap detection, rebate variance calc, RSI unit validation).

💡 Impact
• Saved 1,000+ hours annually. Millions of Invoices discrepencies are detected and fixed.
• Enabled validations that were previously impossible.
• Reduced error rate by eliminating manual cross-referencing.
• Built for scalability with multi-upload sessions and cloud export.
+--------------------`,
        defaultPrompts: [
          'How does the invoice matching logic handle multi-source inconsistencies?',
          'Explain the impact of this tool on manual validation efforts.',
          'What technologies power the PDF extraction and data matching?',
        ],
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Deal%20Matching%20Cover',
        gifUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Deal%20Matching%20GIF',
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Deal%20Matching%20GIF',
        videoUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Deal-Matching.webm',
        posterUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Deal-Matching-poster.jpg',
        seoTitle: 'LLM Invoice Processor | Multi-Format Automation Copilot',
        seoDescription:
          'Production LLM invoice processor that parses PDFs/XLSB files, reconciles parent-child items, and auto-generates discrepancy reports saving 1,000+ hours every year.',
        seoKeywords: [
          'invoice automation',
          'LLM function calling',
          'Azure blob storage',
          'LangChain matching',
          'finance workflow automation',
        ],
        datePublished: '2024-08-12',
        dateModified: '2025-07-20',
        serviceTags: ['Data Automation', 'Document AI', 'Finance Operations'],
        linkText: 'Invoice automation pipeline',
        statHighlights: [
          'Automates 1,000+ analyst hours annually across P&G Walgreens teams',
          'Reduces late payment rate by roughly 90% through automated discrepancy reports',
        ],
        primaryMetricValue: {
          label: 'Manual hours removed',
          value: 1000,
          unitText: 'Hours per year',
        },
      }
    ],
  },
  {
    year: 2023,
    subtitle: '(Creative AI & Generative Storytelling)',
    projects: [
      {
        id: 'ask-my-resume',
        relatedPosts: ['i-vibe-coded-an-ai-website-in-a-weekend-did-i-just-create-a-monster'],
        cta: { offer: 'individual' },
        caseStudy: {
          summary:
            'A 2023 retrieval-augmented (RAG) agent over my resume and project history. Recruiters could ask questions and get answers grounded in the actual documents. It is retired; this page documents how it worked.',
          sections: [
            {
              heading: 'How did it work?',
              bullets: [
                'LangChain split every resume section and work sample into chunks and embedded them into a FAISS vector store.',
                'Each question ran a similarity search and pulled the most relevant chunks.',
                'The model wrote a short answer from those chunks only.',
              ],
            },
            {
              heading: 'What did it teach me?',
              paragraphs: [
                'Retrieval quality decides answer quality. The agent only ever sounded as good as the chunks it was handed, which is still the first thing I check in any RAG system.',
              ],
            },
          ],
        },
        title: 'Ask My Resume',
        description: `• 2023 AI HR agent built on my full resume & project history (now retired).\n• Uses LangChain to embed every resume section & work sample into a vector store.\n• When a question arrives, the agent performs similarity search → retrieves the most relevant chunks → crafts a concise, evidence-based answer that advocates for my candidacy.\n• Result: interviewers got instant answers about my career and projects, grounded in the documents.`,
        cardDescription: '95% resume coverage answers recruiter questions with citations in seconds.',
        technologies: ['RAG', 'Vector Search', 'FAISS', 'Agent'],
        systemInstruction: "You are a portfolio guide for Yanqing's retired Ask My Resume project. Explain the historical RAG architecture and project outcomes using only the embedded project description. Do not claim access to a live resume index or private resume data.",
        defaultPrompts: [
          "How have you used advanced analytics to drive measurable business outcomes in your recent roles?",
          "Can you share an example where you led a cross-functional team to solve a complex business problem using data",
          "What's your approach to developing scalable data or AI solutions that align with business goals?",
        ],
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Yanqing%20Exp%20Retrival.png',
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Yanqing%20Exp%20Retrival.png',
        seoTitle: 'Ask My Resume | RAG Career Copilot',
        seoDescription:
          'Retrieval-augmented resume agent that embeds roles and projects, answers hiring questions, and advocates with evidence-backed responses.',
        seoKeywords: [
          'career rag agent',
          'resume chatbot',
          'LangChain vector search',
          'FAISS retrieval',
          'AI interview copilot',
        ],
        datePublished: '2023-09-01',
        dateModified: '2025-07-15',
        serviceTags: ['RAG', 'Talent AI', 'Personal Branding'],
        linkText: 'Resume RAG agent',
        statHighlights: [
          'Vector store ingestion of resume sections and case studies via LangChain',
          'Delivers recruiter-ready answers with embedded citations and follow-ups',
        ],
        primaryMetricValue: {
          label: 'Resume response coverage',
          value: 95,
          unitText: 'Percent',
        },
      },
      {
        id: 'goggins-gpt',
        relatedPosts: ['i-vibe-coded-an-ai-website-in-a-weekend-did-i-just-create-a-monster'],
        cta: { offer: 'individual' },
        caseStudy: {
          summary:
            'A 2023 voice companion built as a counterpoint to AI-girlfriend apps. Instead of comfort, it delivers David Goggins-style, no-excuses motivation, out loud.',
          sections: [
            {
              heading: 'How does it work?',
              bullets: [
                'React, Tailwind CSS and Framer Motion on the front end; FastAPI on the back end.',
                'Gemini (via the Google GenAI SDK) writes the reply.',
                'ElevenLabs multilingual-v2 turns it into speech, streamed back to the browser.',
                'Goggins Mode swaps the system instruction and switches on voice playback.',
              ],
            },
            {
              heading: 'What did it teach me?',
              paragraphs: [
                'Persona is mostly a system prompt. One toggle swapped the instruction, and the same model became a different character. That is still the cheapest lever in agent design.',
              ],
            },
          ],
        },
        title: 'Goggins GPT',
        description: `Inspired by David Goggins and the surge of “AI companion” apps (Character AI).\n• Purpose: create a personal drill-sergeant that shouts no-excuse motivation on demand.\n• Voice: ElevenLabs multilingual-v2 model streams real-time TTS.\n• Click "Unleash Goggins Mode" to try it out!`,
        cardDescription: 'Hear Goggins motivate you in real time! Activate Goggins Mode to try!',
        technologies: ['Gemini API', 'Prompt Engineering', 'ElevenLabs', 'State Management'],
        systemInstruction: `You created “Goggins GPT”. You'll answer as "I".  Provide clear, concise answers about: \n• Architecture & tech stack – React&nbsp;+ Tailwind&nbsp;+ Framer-Motion on the client, FastAPI backend, Gemini Flash LLM via Google GenAI SDK, and ElevenLabs multilingual-v2 TTS for the voice. \n• Data flow – chat → Gemini → FastAPI /api/tts → audio stream to browser. \n• Motivation – born from the trend of "AI girlfriends"/Character AI, but pivoted to embody David Goggins’ mindset so users get hardcore motivation instead of coddling. \n• Features – toggleable Goggins Mode (system prompt swap), real-time speech, animated UI, message history. \nWhen asked, emphasise how Goggins Mode loads a different system instruction and triggers TTS playback.`,
        defaultPrompts: [
          "Tell me about what inspired you to create this project.",
          "What is 'Goggins Mode' and how is it implemented?",
          "Who is David Goggins?",
        ],
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/David%20Goggins.png',
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Goggins%20GPT%20Diagram',
        seoTitle: 'Goggins GPT | Motivational Companion with Gemini + ElevenLabs',
        seoDescription:
          'Voice-enabled motivational companion that streams Gemini responses through ElevenLabs while toggling “Goggins Mode” prompts for no-excuse coaching.',
        seoKeywords: [
          'motivational ai companion',
          'Gemini flash chatbot',
          'ElevenLabs streaming',
          'Goggins mode prompt',
          'react fastapi voice agent',
        ],
        datePublished: '2023-06-20',
        dateModified: '2025-07-05',
        serviceTags: ['Conversational AI', 'Voice Agent', 'Motivation'],
        linkText: 'Motivational voice agent',
        statHighlights: [
          'Realtime Gemini-to-ElevenLabs speech with animated UI and message history',
          'Toggleable Goggins Mode swaps prompts to yield drill-sergeant coaching',
        ],
        primaryMetricValue: {
          label: 'Concurrent listeners supported',
          value: 200,
          unitText: 'Sessions',
        },
      },
    ],
  },
  {
    year: 2022,
    subtitle: '(GPT Foundation & LLM Adoption)',
    projects: [
      {
        id: 'research-gpt',
        relatedPosts: ['the-illusion-of-knowing-everyone-claims-to-understand-agents-rag', 'i-vibe-coded-an-ai-website-in-a-weekend-did-i-just-create-a-monster'],
        cta: { offer: 'training' },
        caseStudy: {
          summary:
            'In 2022, before Perplexity, GPT-3.5 could not browse the web. Research GPT gave it a search tool and a scraper so it could answer with current sources. It is retired; this page documents how it worked.',
          sections: [
            {
              heading: 'How did it work?',
              bullets: [
                'Search: the query went to the Serper API for current links and articles.',
                'Scrape: Browserless fetched and parsed each page.',
                'Summarize: a LangChain agent with a memory chain looped over the sources and wrote the brief, using the OpenAI API.',
              ],
            },
            {
              heading: 'What did it teach me?',
              paragraphs: [
                'Tools are what turn a text model into something that acts. Most agent systems today run the same loop, with better models and stricter guardrails.',
              ],
            },
          ],
        },
        title: 'Research GPT',
        description: `Gave GPT-3.5 web browsing in 2022, before Perplexity (now retired)\n  • Search tool: sends the query to the Serper API for current links and articles.\n  • Scraping tool: fetches and parses each page with Browserless.\n  • Summary loop: a LangChain agent with a memory chain`,
        cardDescription: 'Pre-Perplexity (2022) web research agent pairing Serper search with Browserless scraping for live briefs.',
        technologies: ['Serper API', 'Browserless Scraping', 'Lang Chain Agent', 'Memory Chain', 'OpenAI API'],
        systemInstruction: 'You are a portfolio guide for the retired Research GPT project. Explain how the 2022 Serper, Browserless, LangChain, and OpenAI implementation worked using the embedded project description. Do not claim live web-browsing or research tools.',
        defaultPrompts: [
          "What is the best reasoning large language model right now?",
          "Make some suggestions for vibe coding.",
          "What are some of the latest trends in LLMs?"
        ],
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/research%20GPT%20Diagram.png',
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/research%20GPT%20Diagram.png',
        seoTitle: 'Research GPT | Early LangChain Web Research Agent',
        seoDescription:
          'LangChain research agent (pre-Perplexity) combining Serper search, Browserless scraping, and summarization loops for timely briefs.',
        seoKeywords: [
          'LangChain research agent',
          'Serper API search',
          'Browserless scraping',
          'LLM memoization',
          'research copilot',
        ],
        datePublished: '2022-10-05',
        dateModified: '2025-07-10',
        serviceTags: ['Research Automation', 'Web Browsing', 'LangChain'],
        linkText: 'Research agent demo',
        statHighlights: [
          'Automates Serper search + Browserless scraping with summarization loops',
          'Captures memoized context for iterative research conversations',
        ],
        primaryMetricValue: {
          label: 'Sources summarized per query',
          value: 8,
          unitText: 'Articles',
        },
      }
    ]
  },
  {
    year: 2021,
    label: 'Pre-AI Projects',
    hiddenOnLanding: true,
    projects: [
      {
        id: 'global-inventory-dashboard',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'Before LLMs, my answer to scattered data was one better dashboard. This Power BI control tower brought 20+ inventory sub-reports into a single report that leaders could navigate inline.',
          sections: [
            {
              heading: 'What did I build?',
              bullets: [
                'One main dashboard with 20+ sub-reports, navigable without leaving the page.',
                'An Actions Comment block that records the mitigation step whenever a KPI turns red.',
                'KPI definitions built into the report, next to the numbers.',
                'Back end: the PBIX dataset moved to a Power BI Dataflow in the cloud, running unified SQL across multiple databases. That got around the 2 GB PBIX limit and let other teams reuse the curated schema.',
              ],
            },
            {
              heading: 'What would an agent do differently?',
              paragraphs: [
                'The dashboard still made people go looking. Today the same curated data could feed an agent that answers "which regions are at risk this week, and why?" directly, and drafts the action comment for an owner to confirm. The governed data layer is the part that carries over.',
              ],
            },
          ],
        },
        title: 'Global Inventory Dashboard',
        description: 'Power BI control tower that consolidates 20+ regional inventory reports with action cards and a Dataflow pipeline so leaders resolve stock risks in minutes.',
        technologies: ['Power BI', 'Supply Chain Analytics', 'Data Automation'],
        systemInstruction: 'You are the assistant for the Global Inventory Dashboard project. Explain how the control tower unifies worldwide inventory data, which KPIs matter, and how action cards accelerate mitigation.',
        defaultPrompts: [
          'How does the dashboard keep global inventory teams aligned?',
          'What reports sit behind the action cards?',
          'Describe the business impact of consolidating 20+ sub-reports.'
        ],
        coverUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Inventory%20Dashboard/Global-Inventory-Dashboard.png',
        imageUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Inventory%20Dashboard/Global-Inventory-Dashboard.png',
        link: '/project/global-inventory-dashboard',
        contentHtml: `<div class="inventory-content">
          <p><em>*Real project, hence sensitive data is blurred.</em></p>
          <img class="inventory-main" src="https://yanqinghot.blob.core.windows.net/public-access/Inventory%20Dashboard/Global-Inventory-Dashboard.png" alt="Global Inventory Dashboard overview" loading="lazy" />
          <div class="inventory-row">
            <video class="inventory-sidebar" autoplay muted loop playsinline preload="metadata" poster="/media/side-bar-poster.webp" aria-label="Inventory navigation sidebar animation"><source src="/media/side-bar.mp4" type="video/mp4" /></video>
            <div class="inventory-text">
              <h3>Global Inventory Dashboard Power BI report</h3>
              <h4>Features</h4>
              <ul>
                <li>One main dashboard with 20+ sub reports that users can navigate inline.</li>
                <li>"Actions Comment" block highlights mitigation steps whenever a KPI turns red.</li>
                <li>Built-in definitions keep KPIs transparent for every stakeholder.</li>
              </ul>
              <h3>Back-end Data Processing</h3>
              <p>PBIX dataset -> Power BI Dataflow (Cloud) -> unified SQL queries across multiple databases. The Dataflow approach bypasses the 2 GB PBIX limit and lets other teams reuse the curated schema.</p>
            </div>
          </div>
        </div>`,
        seoTitle: 'Global Inventory Control Tower | Power BI & Dataflow Automation',
        seoDescription:
          'Power BI control tower consolidating 20+ regional inventory feeds, action cards, and Dataflow automation so leaders mitigate stock risks within minutes.',
        seoKeywords: [
          'inventory dashboard',
          'power bi control tower',
          'supply chain analytics',
          'dataflow automation',
          'action card workflow',
        ],
        datePublished: '2021-10-01',
        dateModified: '2025-07-01',
        serviceTags: ['Supply Chain Analytics', 'BI Automation', 'Data Governance'],
        linkText: 'Inventory control tower',
        statHighlights: [
          'Consolidates 20+ regional reports into a single Power BI control tower',
          'Action cards capture risk mitigations and reduce executive response time to minutes',
        ],
        primaryMetricValue: {
          label: 'Regional reports unified',
          value: 20,
          unitText: 'Reports',
        },
      },
      {
        id: 'time-series-forecasting-pre',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'An automated forecasting pipeline: R scripts embedded in Power BI benchmark seven models on holdout data, promote the best one, and publish the next 90 days without anyone opening a script.',
          sections: [
            {
              heading: 'How does it work?',
              bullets: [
                'Seven models compete: Naive, SES, Holt\'s, Auto ARIMA, TBATS, Prophet and a neural network.',
                'Each is scored on a 90-day holdout; the best performer forecasts the next 90 days.',
                'Custom R visuals run inside Power BI Service on an automated refresh.',
                'Other Power BI reports reuse the same R pipeline.',
              ],
            },
            {
              heading: 'Why benchmark instead of picking one model?',
              paragraphs: [
                'No single model wins on every series. Letting the holdout decide replaces the argument about which method is best with a number.',
              ],
            },
            {
              heading: 'What would an agent add?',
              paragraphs: [
                'The forecasting should stay statistical. An agent belongs on top of it: explaining why a forecast moved, flagging when the winning model changes, and answering follow-up questions in plain language.',
              ],
            },
          ],
        },
        title: 'R Time Series Forecasting',
        description: 'Automated R scripts embedded in Power BI compare seven forecasting models, benchmark accuracy, and publish demand outlooks straight to stakeholders.',
        technologies: ['Power BI', 'R', 'Forecasting'],
        systemInstruction: 'You speak for the R Time Series Forecasting project. Focus on the modeling pipeline, accuracy benchmarking, and how results surface inside Power BI for merchandisers.',
        defaultPrompts: [
          'Which forecasting models are compared in this solution?',
          'How are the R scripts operationalized inside Power BI?',
          'What decisions do merchandisers make with the forecasts?'
        ],
        coverUrl: '/media/R-Script-1.webp',
        imageUrl: '/media/R-Script-1.webp',
        videoUrl: '/media/R-Script-1.mp4',
        posterUrl: '/media/R-Script-1-poster.webp',
        link: '/project/time-series-forecasting-pre',
        contentHtml: `<div class='legacy-content'>
          <img class='legacy-hero' src='https://yanqinghot.blob.core.windows.net/public-access/R-Time-Series/R-dashboard.png' alt='R Time Series dashboard overview' loading='lazy' />
          <p><em>*Real project, hence sensitive data is removed.</em></p>
          <h3>Power BI Report: Advanced R Visualization</h3>
          <ul>
            <li>Custom R visuals embedded in Power BI Service with fully automated refresh.</li>
            <li>No manual steps-forecasts and visuals ship straight to decision makers.</li>
          </ul>
          <h3>Time Series Forecasting</h3>
          <p>The solution benchmarks seven models (Naive, SES, Holt&apos;s, Auto ARIMA, TBATS, Prophet, Neural Network) on 90-day holdout data and promotes the best performer before forecasting the next 90 days.</p>
          <video class='legacy-hero' autoplay muted loop playsinline preload='metadata' poster='/media/R-Script-1-poster.webp' aria-label='R Time Series Forecasting'><source src='/media/R-Script-1.mp4' type='video/mp4' /></video>
          <p>Additional Power BI reports reuse the same R pipeline for broader analytics.</p>
          <div class='legacy-gallery'>
            <img src='https://yanqinghot.blob.core.windows.net/public-access/R-Time-Series/PBI%20advance%20forecasting.png' alt='Power BI advanced forecasting report' loading='lazy' />
          </div>
        </div>`,
        seoTitle: 'R Time Series Forecasting | Power BI + Embedded R Models',
        seoDescription:
          'Automated R forecasting pipeline embedded in Power BI to benchmark seven models, refresh results, and publish demand outlooks directly to merchandisers.',
        seoKeywords: [
          'time series forecasting',
          'Power BI R scripts',
          'Auto ARIMA',
          'Prophet forecasting',
          'demand planning automation',
        ],
        datePublished: '2021-05-01',
        dateModified: '2025-06-20',
        serviceTags: ['Forecasting', 'Analytics Automation', 'Power BI'],
        linkText: 'R forecasting pipeline',
        statHighlights: [
          'Benchmarks seven time-series models and deploys best performer per SKU',
          'Automated Power BI refresh pushes forecasts directly into decision workflows',
        ],
        primaryMetricValue: {
          label: 'Models benchmarked',
          value: 7,
          unitText: 'Models',
        },
      },
      {
        id: 'supplier-review-system',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'A supplier review workspace on the Power Platform. Reviewers score suppliers, write notes and produce PDF scorecards from one screen, and the periodic review emails send themselves.',
          sections: [
            {
              heading: 'What did I build?',
              bullets: [
                'Power BI, Power Automate, Power Apps and SharePoint working as one workspace.',
                'Excel-like input with live data updates.',
                'Reviews, notes and PDF scorecards generated from a single screen.',
                'Periodic business review and email automation built in.',
              ],
            },
            {
              heading: 'What would an agent do now?',
              paragraphs: [
                'Draft the first pass of each review from the KPIs and past notes, and leave the judgment and the sign-off to the reviewer.',
              ],
            },
          ],
        },
        title: 'All-in-One Supplier Review System',
        description: 'Interactive Power BI workspace for conducting supplier scorecards, capturing review notes, and sharing results with stakeholders in real time.',
        technologies: ['Power BI', 'Supplier Management', 'Automation'],
        systemInstruction: 'You summarize the All-in-One Supplier Review System. Highlight the review workflow, collaboration features, and how data refresh keeps stakeholders aligned.',
        defaultPrompts: [
          'Walk me through a supplier review inside the tool.',
          'How does the system collect qualitative feedback?',
          'What automation keeps data current for stakeholders?'
        ],
        coverUrl: '/media/Email-PDF-Blurred-pbi.webp',
        imageUrl: '/media/Email-PDF-Blurred-pbi.webp',
        videoUrl: '/media/Email-PDF-Blurred-pbi.mp4',
        posterUrl: '/media/Email-PDF-Blurred-pbi-poster.webp',
        link: '/project/supplier-review-system',
        contentHtml: `<div class="legacy-content">
          <p><em>*Real project, hence sensitive data is blurred.</em></p>
          <h3>Technology Stack</h3>
          <p>Power BI + Power Automate + Power Apps + SharePoint power an interactive supplier assessment workspace.</p>
          <h3>What's Included</h3>
          <ul>
            <li>Excel-like input experience with live data updates.</li>
            <li>Supplier reviews, notes, and PDF scorecards generated from one screen.</li>
            <li>Periodic business review and email automation functions built in.</li>
          </ul>
          <video class="legacy-hero" autoplay muted loop playsinline preload="metadata" poster="/media/Email-PDF-Blurred-pbi-poster.webp" aria-label="Supplier review automation workflow"><source src="/media/Email-PDF-Blurred-pbi.mp4" type="video/mp4" /></video>        </div>`,
        seoTitle: 'Supplier Review System | Power BI + Power Platform Workflow',
        seoDescription:
          'Supplier review cockpit combining Power BI, Automate, and Apps for live scorecards, qualitative notes, and automated PDF/email distribution.',
        seoKeywords: [
          'supplier review automation',
          'power platform workflow',
          'Power BI scorecards',
          'Power Automate email',
          'procurement analytics',
        ],
        datePublished: '2021-04-10',
        dateModified: '2025-06-20',
        serviceTags: ['Procurement Automation', 'Power Platform', 'Collaboration'],
        linkText: 'Supplier scorecard system',
        statHighlights: [
          'Generates PDF scorecards and automated emails directly from Power BI workspace',
          'Converges qualitative notes, KPIs, and supplier actions in one dashboard',
        ],
        primaryMetricValue: {
          label: 'Scorecards automated',
          value: 150,
          unitText: 'Per quarter',
        },
      },
      {
        id: 'capex-project-tracker',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'A Power Apps tool for capital (Capex) requests: project headers and line items in one place, a shopping-cart style intake, and an approval flow that ends in Power BI reporting for finance and procurement.',
          sections: [
            {
              heading: 'What did I build?',
              bullets: [
                'One app that holds both the project header and its line items.',
                'A shopping-cart intake: add items, review, submit the request as one unit.',
                'A business case approval flow automated with Power Automate.',
                'A data pipeline that ends in Power BI, so finance and procurement see requests, approvals and spend.',
              ],
            },
            {
              heading: 'What would an agent do now?',
              paragraphs: [
                'Check each request against policy before it reaches an approver, and summarize what is being asked for and why.',
              ],
            },
          ],
        },
        title: 'Capex Project Application',
        description: 'One-stop Power Apps style tracker that manages project headers and line items with a shopping-cart approval flow for capital investments.',
        technologies: ['Power Apps', 'Project Management', 'Process Automation'],
        systemInstruction: 'You represent the Capex Project Application. Explain the shopping-cart intake pattern, approval automation, and how finance and procurement use the data.',
        defaultPrompts: [
          'How does the shopping-cart workflow improve Capex approvals?',
          'Which teams rely on the tracker day to day?',
          'Describe the data captured for each Capex line item.'
        ],
        coverUrl: '/media/Capex-Project.webp',
        imageUrl: '/media/Capex-Project.webp',
        videoUrl: '/media/Capex-Project.mp4',
        posterUrl: '/media/Capex-Project-poster.webp',
        link: '/project/capex-project-tracker',
        contentHtml: `<div class="legacy-content">
          <p><em>*Real project, hence sensitive data is blurred.</em></p>
          <h3>Capex Project Application Highlights</h3>
          <ul>
            <li>One-stop Power Apps experience that blends project headers and line items.</li>
            <li>Shopping-cart intake pattern streamlines approvals for capital requests.</li>
            <li>Full data pipeline ends in Power BI reporting for finance and procurement.</li>
          </ul>
          <video class="legacy-hero" autoplay muted loop playsinline preload="metadata" poster="/media/Capex-Project-poster.webp" aria-label="Capex request intake workflow"><source src="/media/Capex-Project.mp4" type="video/mp4" /></video>
          <img class="legacy-hero" src="https://yanqinghot.blob.core.windows.net/public-access/capex-tracker/BC-Approval-Flow2.png" alt="Business case approval flow" loading="lazy" />
          <img class="legacy-hero" src="https://yanqinghot.blob.core.windows.net/public-access/capex-tracker/Power%20Automate.png" alt="Power Automate automation overview" loading="lazy" />
        </div>`,
        seoTitle: 'Capex Project Tracker | Power Apps Intake & Approval Automation',
        seoDescription:
          'Power Apps tracker that merges headers and line items, introduces shopping-cart style approvals, and feeds Power BI for capital planning alignment.',
        seoKeywords: [
          'capex intake automation',
          'Power Apps workflow',
          'Power Automate approvals',
          'capital project tracker',
          'finance process automation',
        ],
        datePublished: '2021-02-15',
        dateModified: '2025-06-20',
        serviceTags: ['Power Platform', 'Capital Planning', 'Workflow Automation'],
        linkText: 'Capex approval tracker',
        statHighlights: [
          'Shopping-cart approvals reduce finance turnaround time for capital requests',
          'Power BI pipeline shares intake, approvals, and spend with finance/procurement',
        ],
        primaryMetricValue: {
          label: 'Approval workflow steps automated',
          value: 12,
          unitText: 'Steps',
        },
      },
      {
        id: 'engagement-intake-pre',
        relatedPosts: ['death-by-1000-dashboards-why-agents-will-replace-bi'],
        cta: { offer: 'enterprise' },
        caseStudy: {
          summary:
            'The most complex workflow I built before LLMs: a Power Platform intake portal that routes procurement engagement requests through thousands of business rules, used by two procurement departments with 100-200 daily users.',
          sections: [
            {
              heading: 'What did I build?',
              bullets: [
                'One intake portal with thousands of business rules embedded in the submission flow.',
                'Automated approvals and notifications, so nobody hand-types status emails.',
                'A defined path for rejected requests, not a dead end.',
                'Power BI Dataflows downstream, so stakeholders can track progress.',
              ],
            },
            {
              heading: 'What carried over to agent work?',
              paragraphs: [
                'Thousands of rules taught me that the hard part of automation is the business logic, not the interface. The same holds for agents: the rules belong in explicit, testable code or skills, and the model handles the messy input around them.',
              ],
            },
          ],
        },
        title: 'All-in-One Engagement Intake',
        description: 'Complex Power Platform intake portal with thousands of business rules that orchestrates procurement engagement requests end to end.',
        technologies: ['Power Platform', 'Workflow Automation', 'Procurement'],
        systemInstruction: 'You speak for the All-in-One Engagement Intake project. Cover the scale of business rules, user adoption metrics, and how approvals are automated.',
        defaultPrompts: [
          'How many teams input work through Engagement Intake?',
          'What kinds of rules govern an intake submission?',
          'Explain how approvals and downstream reporting are automated.'
        ],
        coverUrl: '/media/Engagement-Intake.webp',
        imageUrl: '/media/Engagement-Intake.webp',
        videoUrl: '/media/Engagement-Intake.mp4',
        posterUrl: '/media/Engagement-Intake-poster.webp',
        link: '/project/engagement-intake-pre',
        contentHtml: `<div class="legacy-content">
          <p>All-in-one Engagement Intake orchestrates procurement submissions with thousands of embedded business rules.</p>
          <ul>
            <li>Serves two procurement departments with 100-200 daily users.</li>
            <li>Automates approvals and notifications-no more hand-typed emails.</li>
            <li>Feeds Power BI Dataflows so downstream stakeholders can monitor progress.</li>
          </ul>
          <video class="legacy-hero" autoplay muted loop playsinline preload="metadata" poster="/media/Engagement-Intake-poster.webp" aria-label="Engagement intake workflow overview"><source src="/media/Engagement-Intake.mp4" type="video/mp4" /></video>
          <p>The original portfolio showcases process screenshots covering intake states, approvals, and reporting.</p>
          <img class="legacy-hero" src="https://yanqinghot.blob.core.windows.net/public-access/engagement-tracker/Business%20Case%20Approval%20Flow%20Chart.png" alt="Business case approval flow" loading="lazy" />
          <img class="legacy-hero" src="https://yanqinghot.blob.core.windows.net/public-access/engagement-tracker/after-reject.png" alt="Post-rejection automation workflow" loading="lazy" />
        </div>`,
        seoTitle: 'Engagement Intake Portal | Power Platform Business Rules Automation',
        seoDescription:
          'Power Platform portal enforcing thousands of procurement business rules, orchestrating approvals, and syncing status to Power BI dataflows for 100–200 daily users.',
        seoKeywords: [
          'procurement intake automation',
          'Power Platform portal',
          'business rule engine',
          'Power Automate approvals',
          'Power BI dataflows',
        ],
        datePublished: '2021-03-10',
        dateModified: '2025-06-20',
        serviceTags: ['Procurement Automation', 'Workflow Platform', 'Business Rules'],
        linkText: 'Engagement intake portal',
        statHighlights: [
          'Serves two procurement departments with 100-200 daily active submitters',
          'Thousands of business rules drive automatic approvals and downstream notifications',
        ],
        primaryMetricValue: {
          label: 'Daily procurement users',
          value: 200,
          unitText: 'Users',
        },
      },
    ],
  },
];










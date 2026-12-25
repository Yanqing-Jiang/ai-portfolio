import type { ProjectYear } from './types';

// pageVideo.uploadDate comes from x-ms-creation-time on each original public
// WebM (URLs in e9ad2f9). Later MP4 conversions retain the first upload date.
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
        link: '/supreme-metric',
        linkText: 'Try Supreme Metric',
        coverUrl: '/media/covers/supreme-metric-800.webp',
        imageUrl: '/media/covers/supreme-metric-800.webp',
        ogImage: 'https://yanqing.app/embed/supreme-metric/cover.png',
        seoTitle: 'Supreme Metric — Governed Metric Topology | Yanqing Jiang',
        seoDescription: 'A spec and linter that gives every business question one score metric, one owner, and a review before any number ships. Databricks stays the semantic layer.',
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
        link: '/homer',
        coverUrl: '/media/covers/homer-hero-800.webp',
        imageUrl: '/media/covers/homer-hero-800.webp',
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

Built with the Anthropic Messages API (Claude Haiku 5.5 tool use), FastAPI SSE streaming, and a custom React A2UI renderer.`,
        cardDescription: 'Agent generating UI to fill up a full dashboard on the go with exchangeable widgets using Google A2UI.',
        technologies: ['A2UI Protocol', 'Claude API Tool Use', 'React Renderer', 'SSE Streaming', 'Generative UX'],
        coverUrl: '/media/a2ui-hero-poster.webp',
        imageUrl: '/media/a2ui-hero-poster.webp',
        ogImage: '/og/agent-to-ui.jpg',
        videoUrl: '/media/a2ui-hero.mp4',
        pageVideo: { uploadDate: '2026-03-03T18:20:57Z' },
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
        dateModified: '2026-12-06',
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
        coverUrl: '/media/fortune-teller-discovers-ai-poster.webp',
        imageUrl: '/media/fortune-teller-discovers-ai-poster.webp',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/fortune-teller-discovers-ai-og.jpg',
        videoUrl: '/media/fortune-teller-discovers-ai.mp4',
        posterUrl: '/media/fortune-teller-discovers-ai-poster.webp',
        seoTitle: 'Fortune Agent — BaZi Fortune Reading Agent System',
        seoDescription: 'Tell your fortune with an agent wrapping traditional Chinese fortune books as harness and the OpenAI Agents SDK as agent runtime.',
        seoKeywords: ['BaZi', 'Four Pillars', 'fortune telling', 'AI agents', 'OpenAI Agents SDK'],
        datePublished: '2026-04-06',
        dateModified: '2026-12-06',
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
Step 3 — Generate: FastAPI validates the file, expands the prompt, calls Gemini 3 Pro Image editing, and returns the professional headshot alongside the transparent prompt display with download/share actions.`,
        cardDescription:
          'Upload any photo, get instant AI quality feedback, choose an Executive Suite style, and generate a premium professional headshot.',
        technologies: [
          'Google Gemini 3',
          'Dynamic Prompts',
          'Gemini 3 Pro Image',
          'Prompt Engineering',
          'Gemini SDK',
        ],
        coverUrl: '/media/3-photo-rotate-poster.webp',
        imageUrl: '/media/3-photo-rotate-poster.webp',
        ogImage: '/og/linkedin-photo.jpg',
        videoUrl: '/media/3-photo-rotate.mp4',
        pageVideo: {
          uploadDate: '2026-03-03T18:21:03Z',
          contentUrl: 'https://yanqinghot.blob.core.windows.net/public-access/3-photo-rotate.webm',
        },
        posterUrl: '/media/3-photo-rotate-poster.webp',
        seoTitle: 'AI LinkedIn Headshot Generator | Gemini Image Editing',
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
        dateModified: '2026-12-06',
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
        coverUrl: '/media/covers/next-gen-analytics-agent-poster-800.webp',
        imageUrl: '/media/covers/next-gen-analytics-agent-poster-800.webp',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero-poster.jpg',
        videoUrl: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero.webm',
        posterUrl: '/media/covers/next-gen-analytics-agent-poster-800.webp',
        seoTitle: 'Conversational Analytics Agent | Claude + SQL + Charts',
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
        dateModified: '2026-12-07',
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
        title: 'Agentic Trading Bot',
        // Medium link first line so it appears on top of detail page
        description: `I built an ambitious AI trading bot using LangGraph agents. In one trade, it achieved a jaw-dropping profit of 200%. But just as quickly, I had to pull the plug.\n\nFeel free to ask how I built it, why it worked so well, and the hard lessons that forced me to shut it down.\n\nhttps://medium.com/@yanqing_j/i-built-an-agentic-trading-bot-that-made-200-in-days-heres-why-i-shut-it-down-f9acae222ee5`,
        cardDescription: 'I built an ambitious LLM trading bot that realized a 200% gain, then shut it down for safety.',
        technologies: ['LangGraph', 'IBKR API', 'Unusual Whales', 'Morningstar', 'Agentic Framework'],
        hasChat: true,
        imageUrl: '/media/covers/agentic-trade-bot-720.webp',
        coverUrl: '/media/covers/agentic-trade-bot-720.webp',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/Agentic%20Trading%20Pic.png',
        seoTitle: 'Agentic Trading Bot | LangGraph + IBKR Automation',
        seoDescription:
          'LangGraph multi-agent trading bot connecting IBKR execution, Unusual Whales flow, and Morningstar insights to size trades and achieve a 200% supervised gain.',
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
        dateModified: '2026-12-04',
        serviceTags: ['Agentic Trading', 'Automation', 'Risk Management'],
        linkText: 'Trading bot case study',
        statHighlights: [
          'Delivered a 200% realized gain on SOUN puts before shutdown safeguards triggered',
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
        hasChat: true,
        coverUrl: '/media/covers/next-gen-sql-800.webp',
        imageUrl: '/media/covers/next-gen-sql-800.webp',
        ogImage: 'https://yanqinghot.blob.core.windows.net/public-access/next-gen-sql.png',
        seoTitle: 'Next Gen Analytics SQL Copilot | LangGraph Streaming',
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
        dateModified: '2026-12-07',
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
        title: 'LLM Invoice Processor',
        description: `• Accounting team struggled to validate invoices with complex parent-child item numbers.\n• Millions of dollars in invoices were delayed or unpaid due to mismatches.\n\nResult:\n\n• Automates 1,000+ hours of manual work every year.\n• Dramatically reduces late payment rate by 90%.`,
        cardDescription: 'Automates 1,000 analyst hours and slashes late payments 90% with PDF-to-ledger reconciliation.',
        technologies: ['JavaScript', 'TailwindCSS', 'Function Calling', 'Zero-Shot Prompting', 'JSON Structured Output'],
        hasChat: true,
        coverUrl: '/media/covers/deal-matching-cover-800.webp',
        gifUrl: '/media/covers/deal-matching-poster-600.webp',
        imageUrl: '/media/covers/deal-matching-poster-600.webp',
        videoUrl: 'https://yanqinghot.blob.core.windows.net/public-access/Deal-Matching.webm',
        pageVideo: { uploadDate: '2026-03-03T18:21:34Z' },
        posterUrl: '/media/covers/deal-matching-poster-600.webp',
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
        dateModified: '2026-12-06',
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
        title: 'Ask My Resume',
        description: `• AI HR Agent powered by my full resume & project history that anyone can chat with freely.\n• Uses LangChain to embed every resume section & work sample into a vector store.\n• When a question arrives, the agent performs similarity search → retrieves the most relevant chunks → crafts a concise, evidence-based answer that advocates for my candidacy.\n• Result: interviewers get instant, accurate insights about my career and projects.`,
        cardDescription: '95% resume coverage answers recruiter questions with citations in seconds.',
        technologies: ['RAG', 'Vector Search', 'FAISS', 'Agent'],
        hasChat: true,
        imageUrl: '/media/covers/ask-my-resume-800.webp',
        coverUrl: '/media/covers/ask-my-resume-800.webp',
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
        dateModified: '2026-12-04',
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
        title: 'Goggins GPT',
        description: `Inspired by David Goggins and the surge of “AI companion” apps (Character AI).\n• Purpose: create a personal drill-sergeant that shouts no-excuse motivation on demand.\n• Voice: ElevenLabs multilingual-v2 model streams real-time TTS.\n• Click "Unleash Goggins Mode" to try it out!`,
        cardDescription: 'Hear Goggins motivate you in real time! Activate Goggins Mode to try!',
        technologies: ['Gemini API', 'Prompt Engineering', 'ElevenLabs', 'State Management'],
        hasChat: true,
        imageUrl: '/media/covers/david-goggins-640.webp',
        coverUrl: '/media/covers/goggins-gpt-diagram-800.webp',
        seoTitle: 'Goggins GPT | Motivational Companion, Gemini + ElevenLabs',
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
        dateModified: '2026-12-04',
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
        title: 'Research GPT',
        description: `Equip GPT 3.5 (2022) with web browsing capabilities (before Perplexity)\n  • Search Tool: Sends the query to Serper API to retrieve current links & articles.\n  • Scraping Tool: Fetches and parses content from URLs using Browserless.\n  • Summary Loop: LangChainAgent agent & memoery chain`,
        cardDescription: 'Pre-Perplexity (2022) web research agent pairing Serper search with Browserless scraping for live briefs.',
        technologies: ['Serper API', 'Browserless Scraping', 'Lang Chain Agent', 'Memory Chain', 'OpenAI API'],
        hasChat: true,
        coverUrl: '/media/covers/research-gpt-diagram-800.webp',
        imageUrl: '/media/covers/research-gpt-diagram-800.webp',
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
        dateModified: '2026-12-04',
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
        title: 'Global Inventory Dashboard',
        description: 'Power BI control tower that consolidates 20+ regional inventory reports with action cards and a Dataflow pipeline so leaders resolve stock risks in minutes.',
        technologies: ['Power BI', 'Supply Chain Analytics', 'Data Automation'],
        isLegacy: true,
        coverUrl: '/media/covers/global-inventory-dashboard-800.webp',
        imageUrl: '/media/covers/global-inventory-dashboard-800.webp',
        link: '/project/global-inventory-dashboard',
        seoTitle: 'Global Inventory Control Tower | Power BI + Dataflows',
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
        dateModified: '2026-12-06',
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
        title: 'R Time Series Forecasting',
        description: 'Automated R scripts embedded in Power BI compare seven forecasting models, benchmark accuracy, and publish demand outlooks straight to stakeholders.',
        technologies: ['Power BI', 'R', 'Forecasting'],
        isLegacy: true,
        coverUrl: '/media/R-Script-1-poster.webp',
        imageUrl: '/media/R-Script-1-poster.webp',
        videoUrl: '/media/R-Script-1.mp4',
        pageVideo: { uploadDate: '2026-03-03T18:21:14Z' },
        posterUrl: '/media/R-Script-1-poster.webp',
        link: '/project/time-series-forecasting-pre',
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
        dateModified: '2026-12-06',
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
        title: 'All-in-One Supplier Review System',
        description: 'Interactive Power BI workspace for conducting supplier scorecards, capturing review notes, and sharing results with stakeholders in real time.',
        technologies: ['Power BI', 'Supplier Management', 'Automation'],
        isLegacy: true,
        coverUrl: '/media/Email-PDF-Blurred-pbi-poster.webp',
        imageUrl: '/media/Email-PDF-Blurred-pbi-poster.webp',
        videoUrl: '/media/Email-PDF-Blurred-pbi.mp4',
        pageVideo: { uploadDate: '2026-03-03T18:21:19Z' },
        posterUrl: '/media/Email-PDF-Blurred-pbi-poster.webp',
        link: '/project/supplier-review-system',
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
        dateModified: '2026-12-06',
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
        title: 'Capex Project Application',
        description: 'One-stop Power Apps style tracker that manages project headers and line items with a shopping-cart approval flow for capital investments.',
        technologies: ['Power Apps', 'Project Management', 'Process Automation'],
        isLegacy: true,
        coverUrl: '/media/Capex-Project-poster.webp',
        imageUrl: '/media/Capex-Project-poster.webp',
        videoUrl: '/media/Capex-Project.mp4',
        pageVideo: { uploadDate: '2026-03-03T18:21:24Z' },
        posterUrl: '/media/Capex-Project-poster.webp',
        link: '/project/capex-project-tracker',
        seoTitle: 'Capex Project Tracker | Power Apps Intake & Approvals',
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
        dateModified: '2026-12-06',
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
        title: 'All-in-One Engagement Intake',
        description: 'Complex Power Platform intake portal with thousands of business rules that orchestrates procurement engagement requests end to end.',
        technologies: ['Power Platform', 'Workflow Automation', 'Procurement'],
        isLegacy: true,
        coverUrl: '/media/Engagement-Intake-poster.webp',
        imageUrl: '/media/Engagement-Intake-poster.webp',
        videoUrl: '/media/Engagement-Intake.mp4',
        pageVideo: { uploadDate: '2026-03-03T18:21:30Z' },
        posterUrl: '/media/Engagement-Intake-poster.webp',
        link: '/project/engagement-intake-pre',
        seoTitle: 'Engagement Intake Portal | Power Platform Business Rules',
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
        dateModified: '2026-12-06',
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










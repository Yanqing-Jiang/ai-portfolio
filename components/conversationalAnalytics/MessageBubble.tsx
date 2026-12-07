/**
 * Function: MessageBubble — Renders individual chat messages with charts, tables, news, skills, and artifacts.
 * Called from: ConversationalAnalyticsPage for both historical and streaming message rows.
 * Invokes: Helper format/preview components below plus ProcessPanel when process nodes stream in.
 * Purpose: Prevent runtime crashes during streaming while presenting rich agent responses inside the Next Gen Analytics experience.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ThinkingStep, PlanStep, NewsResult, HtmlArtifact, SkillInfo, ProcessNode, ProcessEdge, AgentInfo, DebugLog } from './hooks/useSSEStream';
import { configService } from '../../services/config';
import { theme, motionVariants } from './styles';
import ProcessPanel from './ProcessPanel';
import LazyECharts from '../shared/LazyECharts';
import {
  DEFAULT_SQL_PLAN_STEPS,
  SqlValueMeta,
  adaptEChartsForDarkTheme,
  cleanSqlCopilotNarrative,
  formatSqlForDisplay,
  normalizeResultTable,
} from './sqlResultUtils';

type ValueMeta = {
  unit?: string;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  scale?: number;
  from_ratio?: boolean;
};

/**
 * Function: getNumericValue — called by formatValueWithUnit to coerce incoming cell values to numbers.
 * Invokes: Number/parseFloat to allow formatted strings like "1,234" or "12.3%".
 * Purpose: Avoid NaN/ReferenceError when rendering streaming data tables.
 */
const getNumericValue = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[%$,]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

/**
 * Function: resolveValueMeta — called by DataPreview to infer display metadata per column name.
 * Invokes: simple heuristics (suffix detection) then merges any explicit meta overrides provided with rows.
 * Purpose: Keep numeric rendering legible without depending on backend-provided formatting.
 */
const resolveValueMeta = (column: string, meta?: ValueMeta): ValueMeta => {
  if (meta) return meta;
  const name = column.toLowerCase();
  if (name.includes('margin') || name.includes('growth') || name.includes('pct') || name.includes('%')) {
    return { suffix: '%', decimals: 1 };
  }
  if (name.includes('revenue') || name.includes('sales') || name.includes('amount') || name.includes('usd')) {
    return { prefix: '$', decimals: 0 };
  }
  return { decimals: 2 };
};

/**
 * Function: formatValueWithUnit — called by DataPreview cell renderer.
 * Invokes: getNumericValue + resolveValueMeta to apply scaling/units/decimals.
 * Purpose: Present numeric cells consistently while leaving non-numeric values untouched.
 */
const formatValueWithUnit = (value: unknown, column: string, meta?: ValueMeta): string => {
  if (value === null || value === undefined) return '—';
  const numeric = getNumericValue(value);
  const finalMeta = resolveValueMeta(column, meta);

  if (numeric === null) {
    return String(value);
  }

  const scaled = finalMeta.scale ? numeric * finalMeta.scale : numeric;
  const decimals = typeof finalMeta.decimals === 'number' ? finalMeta.decimals : 2;
  const formatted = scaled.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return `${finalMeta.prefix ?? ''}${formatted}${finalMeta.suffix ?? ''}`;
};

/**
 * Function: enhanceEChartsConfig — called by MessageBubble before passing chart options to ECharts.
 * Invokes: shallow merge to add dark theming and responsive defaults.
 * Purpose: Prevent undefined helper crash and keep charts readable in the dark theme.
 */
const enhanceEChartsConfig = (config: Record<string, unknown>): Record<string, unknown> => {
  const base = {
    backgroundColor: theme.colors.bg.elevated,
    textStyle: { color: theme.colors.text.primary },
    grid: { left: 50, right: 20, top: 40, bottom: 50 },
    tooltip: { trigger: 'axis', backgroundColor: '#0b1224', borderColor: theme.colors.border.medium },
  };
  return {
    ...base,
    ...config,
    textStyle: { ...base.textStyle, ...(config as any).textStyle },
    grid: { ...base.grid, ...(config as any).grid },
    tooltip: { ...base.tooltip, ...(config as any).tooltip },
  };
};

/**
 * Function: TradingViewWidget — called from MessageBubble when chartConfig.widget_type === 'tradingview'.
 * Invokes: renders an iframe embed using the provided symbol/URL.
 * Purpose: Replace missing helper that previously crashed rendering when trading widgets streamed in.
 */
const TradingViewWidget: React.FC<{ config: Record<string, unknown> }> = ({ config }) => {
  const symbol = (config.symbol as string) || (config.ticker as string) || 'NASDAQ:NVDA';
  const range = (config.range as string) || '1M';
  const embedUrl =
    (config.embed_url as string) ||
    `https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(symbol)}&interval=60&range=${range}&hidesidetoolbar=1&symboledit=1&saveimage=0&toolbarbg=f1f3f6&studies=[]&hideideas=1&theme=dark`;

  return (
    <div className="rounded-xl overflow-hidden border border-gray-800">
      <iframe
        title={`TradingView ${symbol}`}
        src={embedUrl}
        style={{ width: '100%', height: 420, border: '0' }}
        loading="lazy"
        allow="fullscreen"
      />
    </div>
  );
};

/**
 * Function: NewsCard — called from MessageBubble when newsResult stream arrives.
 * Invokes: Maps articles into compact cards.
 * Purpose: Prevent undefined component crash and keep news readable during streaming.
 */
const NewsCard: React.FC<{ news: NewsResult }> = ({ news }) => {
  return (
    <div
      className="rounded-xl border p-4 space-y-3"
      style={{ backgroundColor: theme.colors.bg.elevated, borderColor: theme.colors.border.medium }}
    >
      <div className="flex items-center gap-2">
        <span style={{ color: theme.colors.accent.primary }}>News</span>
        <span className="text-xs" style={{ color: theme.colors.text.muted }}>
          {news.ticker}
        </span>
      </div>
      {news.articles.slice(0, 3).map((article, idx) => (
        <div key={idx} className="text-sm space-y-1">
          <a
            href={article.url}
            target="_blank"
            rel="noreferrer"
            className="font-semibold"
            style={{ color: theme.colors.text.primary }}
          >
            {article.title}
          </a>
          <p style={{ color: theme.colors.text.secondary }} className="text-xs leading-relaxed">
            {article.summary}
          </p>
          <div className="text-[11px]" style={{ color: theme.colors.text.muted }}>
            {article.source} • {article.published_at}
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Function: SQLPreview — called from MessageBubble when dataResult.sql is present.
 * Invokes: Collapsible disclosure to show executed SQL.
 * Purpose: Restore missing helper so SQL streams don’t crash the UI.
 */
const SQLPreview: React.FC<{ sql: string }> = ({ sql }) => {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="rounded-xl border"
      style={{ backgroundColor: theme.colors.bg.elevated, borderColor: theme.colors.border.medium }}
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold"
        style={{ color: theme.colors.text.primary }}
      >
        SQL Preview
        <span style={{ color: theme.colors.text.muted }}>{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <pre
          className="px-4 pb-4 text-xs overflow-x-auto whitespace-pre-wrap"
          style={{ color: theme.colors.text.secondary }}
        >
          {sql}
        </pre>
      )}
    </div>
  );
};

/**
 * Function: DataPreview — called from MessageBubble when tabular data streams in.
 * Invokes: formatValueWithUnit for each cell; renders lightweight table with sticky header.
 * Purpose: Replace missing helper so dataResult rendering no longer throws during streaming.
 * Now includes collapsible state (default collapsed) with row count.
 */
const DataPreview: React.FC<{ data: { rows: unknown[]; columns: string[] } }> = ({ data }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const columns = data.columns && data.columns.length > 0
    ? data.columns
    : Object.keys((data.rows?.[0] as Record<string, unknown>) || {});

  const rowCount = data.rows?.length || 0;

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ backgroundColor: theme.colors.bg.elevated, borderColor: theme.colors.border.medium }}
    >
      {/* Collapsible Header */}
      <button
        onClick={() => setIsExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/5"
        style={{ color: theme.colors.text.primary }}
      >
        <div className="flex items-center gap-2">
          <span>📊</span>
          <span>Data Preview</span>
          <span className="text-xs font-normal px-2 py-0.5 rounded-full" style={{ backgroundColor: theme.colors.bg.tertiary, color: theme.colors.text.muted }}>
            {rowCount} rows
          </span>
        </div>
        <span style={{ color: theme.colors.text.muted }} className="transition-transform" data-expanded={isExpanded}>
          {isExpanded ? '▲ Hide' : '▼ Show'}
        </span>
      </button>

      {/* Collapsible Table Content */}
      {isExpanded && (
        <div className="overflow-auto" style={{ maxHeight: '400px' }}>
          <table className="min-w-full text-left text-sm">
            <thead style={{ backgroundColor: theme.colors.bg.tertiary, position: 'sticky', top: 0 }}>
              <tr>
                {columns.map((col) => (
                  <th key={col} className="px-3 py-2 font-semibold" style={{ color: theme.colors.text.primary }}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(data.rows || []).slice(0, 50).map((row, idx) => {
                const record = row as Record<string, unknown>;
                return (
                  <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? theme.colors.bg.primary : theme.colors.bg.tertiary }}>
                    {columns.map((col) => (
                      <td key={col} className="px-3 py-2 text-xs" style={{ color: theme.colors.text.secondary }}>
                        {formatValueWithUnit(record[col], col)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/**
 * Function: SkillPreview — called from MessageBubble when skillInfo is present.
 * Invokes: fetches SKILL.md content from backend and renders inline with expand/collapse.
 * Purpose: Merge skill info with active skill display, showing full skill details on expand.
 */
const SkillPreview: React.FC<{ skill: SkillInfo }> = ({ skill }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'what'>('content');
  const [skillContent, setSkillContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const backendUrl = configService.getBackendUrl();

  // Fetch skill content when expanded
  React.useEffect(() => {
    if (isExpanded && !skillContent && !isLoading) {
      setIsLoading(true);
      fetch(`${backendUrl}/api/conv-analytics/skills/${skill.id}`)
        .then(res => res.text())
        .then(content => {
          setSkillContent(content);
          setIsLoading(false);
        })
        .catch(() => {
          setSkillContent('Failed to load skill content.');
          setIsLoading(false);
        });
    }
  }, [isExpanded, skillContent, isLoading, backendUrl, skill.id]);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ backgroundColor: theme.colors.bg.elevated, borderColor: theme.colors.border.medium }}
    >
      {/* Header - Clickable to expand */}
      <button
        onClick={() => setIsExpanded(v => !v)}
        className="w-full flex items-center justify-between p-4 transition-colors hover:bg-white/5"
      >
        <div className="flex items-center gap-3">
          <span className="text-lg">⚡</span>
          <div className="text-left">
            <div className="text-sm font-semibold" style={{ color: theme.colors.text.primary }}>
              Active Skill: {skill.name}
            </div>
            <div className="text-xs" style={{ color: theme.colors.text.muted }}>
              ID: {skill.id}
            </div>
          </div>
        </div>
        <span style={{ color: theme.colors.text.muted }} className="text-xs">
          {isExpanded ? '▲' : '▼'}
        </span>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div style={{ borderTop: `1px solid ${theme.colors.border.subtle}` }}>
          {/* Tabs */}
          <div className="flex gap-1 px-4 py-2" style={{ backgroundColor: theme.colors.bg.tertiary }}>
            <button
              onClick={() => setActiveTab('content')}
              className="px-3 py-1.5 rounded-md text-xs font-medium transition-all"
              style={{
                backgroundColor: activeTab === 'content' ? theme.colors.accent.muted : 'transparent',
                color: activeTab === 'content' ? theme.colors.accent.primary : theme.colors.text.secondary,
              }}
            >
              📄 Skill Details
            </button>
            <button
              onClick={() => setActiveTab('what')}
              className="px-3 py-1.5 rounded-md text-xs font-medium transition-all"
              style={{
                backgroundColor: activeTab === 'what' ? theme.colors.accent.muted : 'transparent',
                color: activeTab === 'what' ? theme.colors.accent.primary : theme.colors.text.secondary,
              }}
            >
              ❓ What is a Skill?
            </button>
          </div>

          {/* Tab Content */}
          <div className="p-4 max-h-[300px] overflow-y-auto">
            {activeTab === 'content' ? (
              isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <span className="text-xs" style={{ color: theme.colors.text.muted }}>Loading skill content...</span>
                </div>
              ) : (
                <div className="prose prose-sm max-w-none prose-invert prose-headings:text-slate-100 prose-p:text-slate-300 prose-p:text-xs prose-li:text-xs">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{skillContent || ''}</ReactMarkdown>
                </div>
              )
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-lg" style={{ backgroundColor: theme.colors.bg.tertiary }}>
                  <h3 className="text-sm font-semibold mb-1.5 flex items-center gap-2" style={{ color: theme.colors.text.primary }}>
                    <span style={{ color: theme.colors.accent.primary }}>📄</span>
                    What is a SKILL.md file?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: theme.colors.text.secondary }}>
                    A <strong style={{ color: theme.colors.text.primary }}>SKILL.md</strong> file is a structured markdown document that defines how the AI agent should handle specific types of requests. It acts as a "playbook" that guides the agent's behavior, including which tools to use, how to format responses, and what data to fetch.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { icon: '🎯', title: 'Intent & Triggers', desc: 'Keywords that activate this skill' },
                    { icon: '🛡️', title: 'Guardrails', desc: 'Safety rules and constraints' },
                    { icon: '📊', title: 'Chart Guidance', desc: 'Visualization specifications' },
                    { icon: '📰', title: 'News Hooks', desc: 'When to fetch market context' },
                  ].map((item, idx) => (
                    <div key={idx} className="p-2 rounded-lg" style={{ backgroundColor: theme.colors.bg.tertiary }}>
                      <div className="text-base mb-0.5">{item.icon}</div>
                      <h4 className="text-xs font-medium" style={{ color: theme.colors.text.primary }}>{item.title}</h4>
                      <p className="text-[10px]" style={{ color: theme.colors.text.muted }}>{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------- SQL Copilot Variant Subcomponents ----------------

const SqlPlanProgress: React.FC<{
  steps: PlanStep[];
  thinkingSteps?: ThinkingStep[];
  isStreaming: boolean;
}> = ({ steps, thinkingSteps, isStreaming }) => {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!isStreaming) return;
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isStreaming]);

  const effectiveSteps = steps.length > 0 ? steps : DEFAULT_SQL_PLAN_STEPS;
  const activeStep = effectiveSteps.find((s) => s.status === 'running');
  const latestThinking = thinkingSteps && thinkingSteps.length > 0
    ? thinkingSteps[thinkingSteps.length - 1]
    : null;
  const completedCount = effectiveSteps.filter((s) => s.status === 'completed').length;

  if (!isStreaming) {
    if (steps.length === 0) return null;
    const sqlSummary = steps.find((s) => s.id === 'sql')?.summary;
    return (
      <div
        data-testid="sql-plan-summary"
        className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#A8A096]"
      >
        <span className="inline-flex items-center gap-1.5 text-emerald-400">
          <span aria-hidden="true">✓</span>
          <span>{completedCount}/{effectiveSteps.length} steps completed</span>
        </span>
        {sqlSummary && (
          <>
            <span className="text-[#37332E]" aria-hidden="true">·</span>
            <span>{sqlSummary}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="sql-plan-progress"
      role="status"
      aria-live="polite"
      className="rounded-xl border border-[#37332E] bg-[#191816] p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2 w-2 rounded-full bg-[#F04A32] animate-pulse shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs sm:text-sm font-semibold text-[#F1EADF] truncate">
            {activeStep?.label || latestThinking?.message || 'Running SQL analytics agent...'}
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#A8A096] tabular-nums shrink-0">
          {elapsedSec > 0 ? `Working · ${elapsedSec}s` : 'Working...'}
        </span>
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {effectiveSteps.map((step) => {
          const isRunning = step.status === 'running';
          const isCompleted = step.status === 'completed';
          const isError = step.status === 'error';
          return (
            <li
              key={step.id}
              data-step-status={step.status}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                isRunning
                  ? 'border-[#F04A32]/60 bg-[#F04A32]/10 text-[#F1EADF]'
                  : isCompleted
                    ? 'border-emerald-500/30 bg-emerald-500/5 text-[#D6CFC4]'
                    : isError
                      ? 'border-red-500/40 bg-red-500/10 text-red-300'
                      : 'border-[#37332E] bg-[#12110F]/60 text-[#A8A096]'
              }`}
            >
              <span className="mt-0.5 shrink-0 font-mono text-[11px]" aria-hidden="true">
                {isCompleted ? '✓' : isRunning ? '●' : isError ? '✕' : '○'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-medium leading-snug truncate">{step.label}</div>
                {step.summary && (
                  <div className="text-[11px] text-[#A8A096] truncate mt-0.5">
                    {step.summary}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {latestThinking?.message && (
        <p className="text-[11px] font-mono text-[#A8A096] truncate">
          {latestThinking.message}
        </p>
      )}
    </div>
  );
};

const SqlResultTableCard: React.FC<{
  data: { rows: unknown[]; columns: string[] };
  valueMeta?: SqlValueMeta;
}> = ({ data, valueMeta }) => {
  const normalized = useMemo(
    () => normalizeResultTable(data, valueMeta),
    [data, valueMeta]
  );

  if (normalized.columns.length === 0 || normalized.rows.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="sql-result-table"
      aria-label="Query results table"
      className="rounded-xl border border-[#37332E] bg-[#191816] overflow-hidden min-w-0"
    >
      <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-[#37332E]">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A8A096]">
          Query Results
        </span>
        <span className="font-mono text-[11px] px-2 py-0.5 rounded-[4px] border border-[#37332E] bg-[#12110F] text-[#D6CFC4] tabular-nums">
          {normalized.rows.length} {normalized.rows.length === 1 ? 'row' : 'rows'}
        </span>
      </div>
      <div className="max-h-[280px] overflow-auto">
        <table className="w-full min-w-[280px] text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-[#22201D] border-b border-[#37332E]">
            <tr>
              {normalized.columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#F1EADF] whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#37332E]/60">
            {normalized.rows.map((row, idx) => (
              <tr
                key={idx}
                className={idx % 2 === 0 ? 'bg-[#191816]' : 'bg-[#151412]'}
              >
                {normalized.columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-3 py-1.5 whitespace-nowrap ${
                      col.align === 'right'
                        ? 'text-right font-mono tabular-nums text-[#F1EADF]'
                        : 'text-left text-[#D6CFC4]'
                    }`}
                  >
                    {row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const SqlCollapsibleCodeBlock: React.FC<{ sql: string }> = ({ sql }) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const formattedSql = useMemo(() => formatSqlForDisplay(sql), [sql]);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(sql).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }).catch(() => {});
    }
  };

  return (
    <section
      data-testid="sql-code-block"
      aria-label="Generated SQL query"
      className="rounded-xl border border-[#37332E] bg-[#191816] overflow-hidden min-w-0"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex-1 flex items-center justify-between gap-3 text-left min-h-[32px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F04A32] rounded-[4px]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A8A096]">
              Generated SQL
            </span>
            <span className="hidden sm:inline font-mono text-[11px] text-[#7D766D] truncate max-w-[320px]">
              comp_financials
            </span>
          </span>
          <span className="font-mono text-[11px] text-[#F04A32] shrink-0">
            {open ? 'Hide SQL ▲' : 'Show SQL ▼'}
          </span>
        </button>
        {open && (
          <button
            type="button"
            onClick={handleCopy}
            className="ml-2 px-2.5 py-1 rounded-[4px] border border-[#37332E] bg-[#12110F] font-mono text-[11px] text-[#D6CFC4] hover:text-[#F1EADF] hover:border-[#A8A096] transition-colors shrink-0"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
      {open && (
        <pre className="px-4 py-3 text-xs font-mono leading-relaxed text-[#D6CFC4] bg-[#12110F] border-t border-[#37332E] overflow-x-auto whitespace-pre">
          <code>{formattedSql}</code>
        </pre>
      )}
    </section>
  );
};

// Main MessageBubble component
interface MessageBubbleProps {
  role: 'user' | 'assistant';
  content: string;
  thinkingSteps?: ThinkingStep[];
  planSteps?: PlanStep[];
  chartConfig?: Record<string, unknown> | null;
  dataResult?: { rows: unknown[]; columns: string[]; sql?: string } | null;
  newsResult?: NewsResult | null;
  isStreaming?: boolean;
  agentLabel?: string | null;
  htmlArtifact?: HtmlArtifact | null;
  skillInfo?: SkillInfo | null;
  variant?: 'agent' | 'sql-copilot';
  isMobile?: boolean;

  // Agent Process Props
  processNodes?: ProcessNode[];
  processEdges?: ProcessEdge[];
  activeAgent?: AgentInfo | null;
  agentMode?: string;
  debugLogs?: DebugLog[];
  runId?: string | null;
  permissionState?: string | null;
}

/**
 * Function: MessageBubble — Called from ConversationalAnalyticsPage message history and active stream.
 * Invokes: ProcessPanel (inline mode) plus TradingViewWidget/NewsCard/SQLPreview/DataPreview/SkillPreview renderers,
 *          or the ordered Chart -> Result Table -> Collapsible SQL -> Written Insight layout for `sql-copilot`.
 * Purpose: Render rich assistant/user bubbles without crashing when new agent payloads stream in.
 */
const MessageBubble: React.FC<MessageBubbleProps> = ({
  role,
  content,
  thinkingSteps,
  planSteps,
  chartConfig,
  dataResult,
  newsResult,
  isStreaming,
  agentLabel: _agentLabel,
  htmlArtifact,
  skillInfo,
  variant = 'agent',
  isMobile = false,
  processNodes,
  processEdges,
  activeAgent,
  agentMode,
  debugLogs,
  runId,
  permissionState,
}) => {
  const isUser = role === 'user';
  const isSqlCopilot = variant === 'sql-copilot';
  const isTradingView = (chartConfig as any)?.widget_type === 'tradingview';

  const chartOptions = useMemo(() => {
    if (!chartConfig || isTradingView) return chartConfig;
    return isSqlCopilot
      ? adaptEChartsForDarkTheme(chartConfig as Record<string, unknown>, isMobile)
      : enhanceEChartsConfig(chartConfig as Record<string, unknown>);
  }, [chartConfig, isTradingView, isSqlCopilot, isMobile]);

  const resolvedHtmlUrl = useMemo(() => {
    if (!htmlArtifact?.url) return null;
    const backendUrl = configService.getBackendUrl();
    return htmlArtifact.url.startsWith('http')
      ? htmlArtifact.url
      : `${backendUrl}${htmlArtifact.url}`;
  }, [htmlArtifact]);

  // Remove [SKILL: xxx] pattern from content since skill info is shown separately in SkillPreview bubble
  const cleanedContent = useMemo(() => {
    if (!content) return content;
    if (isSqlCopilot) {
      return cleanSqlCopilotNarrative(content);
    }
    // Remove patterns like [SKILL: margins_vs_peers] or [SKILL: some_skill_name]
    return content.replace(/\[SKILL:\s*[\w_-]+\]\s*/gi, '').trim();
  }, [content, isSqlCopilot]);

  if (isSqlCopilot) {
    const valueMeta = (chartConfig as { value_meta?: SqlValueMeta } | null)?.value_meta;
    const unitBadge =
      valueMeta?.unit === 'billions_usd'
        ? 'USD · Billions'
        : valueMeta?.unit === 'millions_usd'
          ? 'USD · Millions'
          : valueMeta?.unit === 'percentage'
            ? 'Percentage'
            : null;

    return (
      <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-5 min-w-0`}>
        <div className={isUser ? 'max-w-[90%] sm:max-w-[78%] min-w-0' : 'w-full min-w-0'}>
          {isUser ? (
            <div className="px-4 py-2.5 rounded-2xl rounded-br-sm border border-[#F04A32]/40 bg-[#23211E] text-[#F1EADF]">
              <p className="text-sm leading-relaxed break-words">{content}</p>
            </div>
          ) : (
            <div className="space-y-4 min-w-0" data-testid="sql-assistant-response">
              {/* Streaming progress / completed step summary */}
              <SqlPlanProgress
                steps={planSteps || []}
                thinkingSteps={thinkingSteps}
                isStreaming={!!isStreaming}
              />

              {/* 1. Chart (ECharts adapted for dark background) */}
              {chartConfig && isTradingView && <TradingViewWidget config={chartConfig} />}
              {chartOptions && !isTradingView && (
                <section
                  data-testid="sql-chart-card"
                  aria-label="Query visualization"
                  className="rounded-xl border border-[#37332E] bg-[#191816] overflow-hidden min-w-0"
                >
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-[#37332E]">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A8A096]">
                      Chart
                    </span>
                    {unitBadge && (
                      <span className="font-mono text-[11px] text-[#A8A096]">
                        {unitBadge}
                      </span>
                    )}
                  </div>
                  <div className="p-2 sm:p-3 min-w-0">
                    <LazyECharts
                      option={chartOptions as Record<string, unknown>}
                      style={{ height: isMobile ? '280px' : '340px', width: '100%' }}
                      opts={{ renderer: 'canvas' }}
                      fallbackHeight={isMobile ? 280 : 340}
                    />
                  </div>
                </section>
              )}

              {/* 2. Compact Result Table of returned rows */}
              {dataResult && dataResult.rows && dataResult.rows.length > 0 && (
                <SqlResultTableCard data={dataResult} valueMeta={valueMeta} />
              )}

              {/* 3. Generated SQL in a collapsible code block */}
              {dataResult && dataResult.sql && (
                <SqlCollapsibleCodeBlock sql={dataResult.sql} />
              )}

              {/* 4. Written Insight */}
              {cleanedContent && (
                <section
                  data-testid="sql-insight"
                  aria-label="Written insight"
                  className="rounded-xl border border-[#37332E] bg-[#191816] p-4 sm:p-5 min-w-0 overflow-hidden"
                >
                  <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#A8A096]">
                    Insight
                  </div>
                  <div
                    className="prose prose-sm max-w-none prose-invert break-words
                      prose-headings:text-[#F1EADF] prose-headings:font-semibold prose-headings:mt-4 prose-headings:mb-2
                      prose-p:text-[#D6CFC4] prose-p:leading-relaxed prose-p:my-2
                      prose-strong:text-[#F1EADF] prose-strong:font-semibold
                      prose-ul:my-2 prose-li:text-[#D6CFC4] prose-li:my-0.5
                      prose-a:text-[#F04A32] prose-a:no-underline hover:prose-a:underline
                      prose-code:text-[#F04A32] prose-code:bg-[#12110F] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-xs
                      prose-pre:bg-[#12110F] prose-pre:rounded-lg prose-pre:p-3 prose-pre:overflow-x-auto
                      prose-th:text-[#F1EADF] prose-td:text-[#D6CFC4] prose-thead:border-[#37332E] prose-tr:border-[#37332E]/60
                    "
                  >
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({ children }) => (
                          <div className="overflow-x-auto my-3">
                            <table className="w-full text-xs">{children}</table>
                          </div>
                        ),
                      }}
                    >
                      {cleanedContent}
                    </ReactMarkdown>
                    {isStreaming && (
                      <span
                        className="inline-block w-1.5 h-4 ml-1 align-middle bg-[#F04A32] animate-pulse"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      {...motionVariants.fadeInUp}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-5`}
    >
      <div
        className={`max-w-[85%] ${isUser ? '' : 'w-full'}`}
        style={{ maxWidth: isUser ? '70%' : '100%' }}
      >
        {/* User message */}
        {isUser && (
          <div
            className="px-5 py-3 rounded-2xl"
            style={{
              background: theme.colors.user.bg,
              color: theme.colors.user.text,
              borderRadius: '20px 20px 4px 20px',
            }}
          >
            <p className="text-sm leading-relaxed">{content}</p>
          </div>
        )}

        {/* Assistant message */}
        {!isUser && (
          <div className="space-y-4">
            {/* Agent Process Flow (Inline) — collapsible on mobile */}
            {processNodes && processNodes.length > 0 && (
              <details className="group" open>
                <summary className="sm:hidden cursor-pointer text-xs text-blue-400 font-medium py-1 list-none flex items-center gap-1">
                  <span className="group-open:rotate-90 transition-transform">▶</span>
                  Show agent process ({processNodes.length} steps)
                </summary>
                <ProcessPanel
                  mode="inline"
                  isStreaming={!!isStreaming}
                  processNodes={processNodes}
                  processEdges={processEdges || []}
                  activeAgent={activeAgent || null}
                  agentMode={agentMode || 'single'}
                  skillInfo={skillInfo}
                  debugLogs={debugLogs || []}
                  runId={runId}
                  permissionState={permissionState}
                />
              </details>
            )}

            {/* TradingView Widget */}
            {chartConfig && isTradingView && <TradingViewWidget config={chartConfig} />}

            {/* ECharts visualization */}
            {chartOptions && !isTradingView && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl overflow-hidden"
                style={{
                  backgroundColor: theme.colors.bg.elevated,
                  border: `1px solid ${theme.colors.border.medium}`,
                }}
              >
                <div
                  className="px-4 py-2.5 flex items-center gap-2"
                  style={{ borderBottom: `1px solid ${theme.colors.border.subtle}` }}
                >
                  <span className="text-lg">📊</span>
                  <span className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                    Chart
                  </span>
                </div>
                <div className="p-3">
                  <LazyECharts
                    option={chartOptions as Record<string, unknown>}
                    style={{ height: '340px', width: '100%' }}
                    theme="light"
                    opts={{ renderer: 'canvas' }}
                    fallbackHeight={340}
                  />
                </div>
              </motion.div>
            )}

            {/* News Card */}
            {newsResult && newsResult.articles && newsResult.articles.length > 0 && (
              <NewsCard news={newsResult} />
            )}

            {/* Skill Preview - Collapsible widget showing detected SKILL.md */}
            {skillInfo && (
              <SkillPreview skill={skillInfo} />
            )}

            {/* SQL Preview - Collapsible widget showing executed query */}
            {dataResult && dataResult.sql && (
              <SQLPreview sql={dataResult.sql} />
            )}

            {/* Data Preview */}
            {dataResult && dataResult.rows && dataResult.rows.length > 0 && (
              <DataPreview data={dataResult} />
            )}

            {/* HTML Artifact (showcase) */}
            {htmlArtifact && resolvedHtmlUrl && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl overflow-hidden"
                style={{
                  backgroundColor: theme.colors.bg.elevated,
                  border: `1px solid ${theme.colors.border.medium}`,
                }}
              >
                <div
                  className="px-4 py-2.5 flex items-center gap-2"
                  style={{ borderBottom: `1px solid ${theme.colors.border.subtle}` }}
                >
                  <span className="text-lg">🎨</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                      {htmlArtifact.title || 'Showcase'}
                    </div>
                    <div className="text-xs" style={{ color: theme.colors.text.muted }}>
                      {htmlArtifact.description}
                    </div>
                  </div>
                  <a
                    href={resolvedHtmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold"
                    style={{ color: theme.colors.accent.primary }}
                  >
                    Open ↗
                  </a>
                </div>
                <div className="bg-black" style={{ aspectRatio: '16 / 10', minHeight: 260 }}>
                  <iframe
                    src={resolvedHtmlUrl}
                    title={htmlArtifact.title || 'Showcase'}
                    style={{ border: '0', width: '100%', height: '100%' }}
                    loading="lazy"
                  />
                </div>
              </motion.div>
            )}

            {/* Markdown content */}
            {cleanedContent && (
              <div
                className="prose prose-sm max-w-none prose-invert
                  prose-headings:text-slate-100 prose-headings:font-semibold prose-headings:mt-4 prose-headings:mb-2
                  prose-h2:text-xl prose-h3:text-lg
                  prose-p:text-slate-300 prose-p:leading-relaxed prose-p:my-2
                  prose-strong:text-amber-400 prose-strong:font-semibold
                  prose-ul:my-2 prose-li:text-slate-300 prose-li:my-0.5
                  prose-a:text-blue-400 prose-a:no-underline hover:prose-a:underline
                  prose-code:text-amber-400 prose-code:bg-slate-800 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:text-sm
                  prose-pre:bg-slate-800 prose-pre:rounded-xl prose-pre:p-4
                "
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{cleanedContent}</ReactMarkdown>
                {isStreaming && (
                  <motion.span
                    className="inline-block w-0.5 h-5 ml-0.5"
                    style={{ backgroundColor: theme.colors.accent.primary }}
                    animate={{ opacity: [1, 0] }}
                    transition={{ duration: 0.5, repeat: Infinity }}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default MessageBubble;

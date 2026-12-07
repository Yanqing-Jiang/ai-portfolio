import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';

import ConversationalAnalyticsPage from '@/components/conversationalAnalytics/ConversationalAnalyticsPage';
import {
  adaptEChartsForDarkTheme,
  cleanSqlCopilotNarrative,
  formatSqlForDisplay,
  normalizeResultTable,
} from '@/components/conversationalAnalytics/sqlResultUtils';
import ProjectView from '@/components/ProjectView';
import { PROJECT_DATA } from '@/constants';
import { PROJECT_CHAT_DETAILS } from '@/constants/projectChatDetails';

// Mock LazyECharts so Vitest (jsdom without canvas) inspects the exact option passed to ECharts.
vi.mock('@/components/shared/LazyECharts', () => ({
  default: ({ option, theme }: { option: Record<string, unknown>; theme?: string }) => (
    <div
      data-testid="mock-echarts"
      data-theme={theme ?? 'dark-custom'}
      data-bg={String(option?.backgroundColor ?? '')}
      data-title-color={String((option?.title as Record<string, any>)?.textStyle?.color ?? '')}
      data-series-count={String(Array.isArray(option?.series) ? option.series.length : 0)}
    >
      <canvas aria-label={String((option?.title as Record<string, any>)?.text ?? 'Chart')} />
    </div>
  ),
}));

const FIXTURE_PATH = path.resolve(__dirname, '../fixtures/sample-stream-nvda-amd.sse');
const RECORDED_SSE = readFileSync(FIXTURE_PATH, 'utf-8');

function extractRecordedEvent(type: string): Record<string, any> | null {
  for (const line of RECORDED_SSE.split('\n')) {
    if (!line.startsWith('data: ')) continue;
    try {
      const parsed = JSON.parse(line.slice(6));
      if (parsed.type === type) return parsed.data;
    } catch {
      // ignore
    }
  }
  return null;
}

function createStreamingSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(encoder.encode(chunks[index++]));
      } else {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('sqlResultUtils (built from recorded NVDA vs AMD SSE)', () => {
  it('adapts the recorded white-background ECharts config to a readable dark theme', () => {
    const chartEvent = extractRecordedEvent('chart');
    expect(chartEvent?.config?.backgroundColor).toBe('#ffffff');
    expect(chartEvent?.config?.title?.textStyle?.color).toBe('#111827');

    const adapted = adaptEChartsForDarkTheme(chartEvent!.config, false);
    expect(adapted.backgroundColor).toBe('transparent');
    expect((adapted.textStyle as Record<string, unknown>).color).toBe('#F1EADF');
    expect((adapted.title as Record<string, any>).textStyle.color).toBe('#F1EADF');
    expect((adapted.legend as Record<string, any>).orient).toBe('horizontal');
    expect((adapted.legend as Record<string, any>).textStyle.color).toBe('#D6CFC4');
    expect((adapted.yAxis as Record<string, any>).axisLabel.formatter).toBe('${value}B');

    const tooltip = adapted.tooltip as Record<string, any>;
    expect(tooltip.backgroundColor).toBe('#191816');
    expect(tooltip.valueFormatter(57.00599808)).toBe('$57.0B');
    expect(tooltip.valueFormatter(9.246000128)).toBe('$9.2B');
  });

  it('normalizes the recorded 16 SQL rows into compact Period labels and $B human-readable numbers', () => {
    const dataEvent = extractRecordedEvent('data');
    const chartEvent = extractRecordedEvent('chart');
    expect(dataEvent?.rows).toHaveLength(16);

    const normalized = normalizeResultTable(dataEvent as any, chartEvent?.config?.value_meta);
    expect(normalized.columns.map((c) => c.label)).toEqual(['Ticker', 'Period', 'Revenue']);
    expect(normalized.rows).toHaveLength(16);

    const amdQ3 = normalized.rows[0];
    const nvdaQ3 = normalized.rows[1];
    expect(amdQ3).toEqual({ ticker: 'AMD', __period__: '2025 Q3', revenue: '$9.2B' });
    expect(nvdaQ3).toEqual({ ticker: 'NVDA', __period__: '2025 Q3', revenue: '$57.0B' });
  });

  it('handles FY annual rows, margins, negatives, and SQL/narrative formatting', () => {
    const table = normalizeResultTable({
      columns: ['ticker', 'calendar_year', 'calendar_quarter_num', 'gross_margin', 'free_cash_flow'],
      rows: [
        {
          ticker: 'INTC',
          calendar_year: 2024,
          calendar_quarter_num: null,
          gross_margin: 0.362,
          free_cash_flow: -2450000000,
        },
      ],
    });
    expect(table.columns.map((c) => c.label)).toEqual(['Ticker', 'Period', 'Gross Margin', 'Free Cash Flow']);
    expect(table.rows[0]).toEqual({
      ticker: 'INTC',
      __period__: 'FY 2024',
      gross_margin: '36.2%',
      free_cash_flow: '-$2.5B',
    });

    const sql = formatSqlForDisplay(
      "SELECT ticker, value FROM comp_financials WHERE ticker = 'NVDA' AND metric = 'Revenue' ORDER BY calendar_year DESC LIMIT 10"
    );
    expect(sql).toContain('\nFROM comp_financials');
    expect(sql).toContain('\nWHERE ticker');

    const cleaned = cleanSqlCopilotNarrative(
      "[SKILL: revenue_comparison] I'll pull revenue for NVDA and AMD.The query returned 16 rows ($57.0B).Let me chart it."
    );
    expect(cleaned).not.toContain('[SKILL:');
    expect(cleaned).toContain('AMD.\n\nThe query');
    expect(cleaned).toContain('$57.0B');
  });
});

describe('ConversationalAnalyticsPage sql-copilot variant', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    Element.prototype.scrollTo = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders the three starter prompts for next-gen-analytics-sql and streams chart -> table -> SQL -> insight in order', async () => {
    const user = userEvent.setup();
    const expectedPrompts = PROJECT_CHAT_DETAILS['next-gen-analytics-sql'].defaultPrompts;
    const onFirstMessage = vi.fn();

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/conv-analytics/stream')) {
        return createStreamingSseResponse([RECORDED_SSE]);
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    render(
      <ConversationalAnalyticsPage
        variant="sql-copilot"
        title="Next Gen Analytics (SQL)"
        starterPrompts={expectedPrompts}
        onFirstMessage={onFirstMessage}
      />
    );

    // All three starter prompts render on welcome
    for (const prompt of expectedPrompts) {
      expect(screen.getByRole('button', { name: new RegExp(prompt, 'i') })).toBeInTheDocument();
    }

    // Click the NVDA vs AMD starter prompt
    await user.click(
      screen.getByRole('button', {
        name: /Show me the revenue trends for NVDA vs AMD over the last 8 quarters/i,
      })
    );

    expect(onFirstMessage).toHaveBeenCalledTimes(1);

    // Verify POST payload uses single agent mode
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    const streamCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('/api/conv-analytics/stream')
    );
    expect(streamCall).toBeDefined();
    const reqBody = JSON.parse(String(streamCall![1]?.body));
    expect(reqBody.message).toBe(expectedPrompts[0]);
    expect(reqBody.agent_mode).toBe('single');

    // Wait for all 4 result sections to render
    const chartCard = await screen.findByTestId('sql-chart-card');
    const resultTable = await screen.findByTestId('sql-result-table');
    const sqlBlock = await screen.findByTestId('sql-code-block');
    const insightBlock = await screen.findByTestId('sql-insight');

    // Assert strict DOM order: Chart -> Result Table -> Collapsible SQL -> Written Insight
    expect(
      chartCard.compareDocumentPosition(resultTable) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      resultTable.compareDocumentPosition(sqlBlock) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      sqlBlock.compareDocumentPosition(insightBlock) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Chart uses dark-theme normalization (not white bg / light theme)
    const mockChart = within(chartCard).getByTestId('mock-echarts');
    expect(mockChart).toHaveAttribute('data-theme', 'dark-custom');
    expect(mockChart).toHaveAttribute('data-bg', 'transparent');
    expect(mockChart).toHaveAttribute('data-title-color', '#F1EADF');
    expect(mockChart).toHaveAttribute('data-series-count', '2');

    // Compact result table renders 16 formatted rows with Period labels and $B numbers
    const tableBodyRows = within(resultTable).getAllByRole('row');
    expect(tableBodyRows).toHaveLength(17); // 1 header + 16 data rows
    expect(within(resultTable).getByText('$57.0B')).toBeInTheDocument();
    expect(within(resultTable).getByText('$9.2B')).toBeInTheDocument();
    expect(within(resultTable).getAllByText('2025 Q3').length).toBeGreaterThanOrEqual(2);

    // SQL block starts collapsed and expands on click
    const sqlToggle = within(sqlBlock).getByRole('button', { name: /Generated SQL/i });
    expect(sqlToggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(sqlBlock).queryByText(/SELECT ticker/i)).not.toBeInTheDocument();

    await user.click(sqlToggle);
    expect(sqlToggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(sqlBlock).getByText(/FROM comp_financials/i)).toBeInTheDocument();

    // Written insight contains the key observations
    expect(within(insightBlock).getByText(/NVDA grew about 4\.2x/i)).toBeInTheDocument();
  });

  it('shows live plan step progress while the SSE stream is in flight', async () => {
    const user = userEvent.setup();
    const encoder = new TextEncoder();
    let releaseStream!: () => void;

    const firstLines = RECORDED_SSE.split('\n').slice(0, 62).join('\n') + '\n';
    const restLines = RECORDED_SSE.split('\n').slice(62).join('\n');

    globalThis.fetch = vi.fn(async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(firstLines));
          releaseStream = () => {
            controller.enqueue(encoder.encode(restLines));
            controller.close();
          };
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      });
    }) as typeof fetch;

    render(
      <ConversationalAnalyticsPage
        variant="sql-copilot"
        title="Next Gen Analytics (SQL)"
        starterPrompts={PROJECT_CHAT_DETAILS['next-gen-analytics-sql'].defaultPrompts}
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: /Show me the revenue trends for NVDA vs AMD over the last 8 quarters/i,
      })
    );

    // Progress card with plan steps appears while streaming
    const progress = await screen.findByTestId('sql-plan-progress');
    const stepList = within(progress).getByRole('list');
    expect(within(stepList).getByText('Understand question')).toBeInTheDocument();
    expect(within(stepList).getByText('Query comp_financials')).toBeInTheDocument();
    expect(within(stepList).getByText('Build chart')).toBeInTheDocument();
    expect(within(stepList).getByText('Summarize insights')).toBeInTheDocument();
    expect(within(progress).getByText('Executing SQL query')).toBeInTheDocument();

    await act(async () => {
      releaseStream();
    });

    await screen.findByTestId('sql-chart-card');
    expect(screen.queryByTestId('sql-plan-progress')).not.toBeInTheDocument();
  });

  it('keeps the default agent variant visually and functionally unchanged', () => {
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })) as typeof fetch;
    render(<ConversationalAnalyticsPage />);

    expect(screen.getAllByText(/Agent \+ Skills\.md/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Single Agent/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Multi-Agent Run/i })).toBeInTheDocument();
    expect(screen.queryByTestId('sql-copilot-welcome')).not.toBeInTheDocument();
  });

  it('SSR-renders ProjectView for next-gen-analytics-sql with single H1, header/hero, and ProjectExtras', () => {
    const project = PROJECT_DATA.flatMap((y) => y.projects).find(
      (p) => p.id === 'next-gen-analytics-sql'
    )!;
    const helmetContext: { helmet?: HelmetServerState } = {};

    const html = renderToString(
      <HelmetProvider context={helmetContext}>
        <StaticRouter location="/project/next-gen-analytics-sql">
          <ProjectView project={project} />
        </StaticRouter>
      </HelmetProvider>
    );

    // Single H1 preserved for SEO
    const h1Matches = html.match(/<h1\b/gi) ?? [];
    expect(h1Matches).toHaveLength(1);
    expect(html).toContain('Next Gen Analytics (SQL)');
    // Existing hero description & ProjectExtras preserved
    expect(html).toContain('Real-time financial data analysis with direct SQL generation');
    expect(html).toContain('data-project-extras="next-gen-analytics-sql"');
  });
});

/**
 * Utilities for the Next Gen Analytics (SQL) copilot variant:
 * - Dark-theme ECharts config normalization
 * - Compact result table period synthesis & human-readable number formatting
 * - Light SQL readability formatting & narrative boundary cleanup
 */

import type { PlanStep } from './hooks/useSSEStream';

export type SqlValueMeta = {
  unit?: string;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  scale?: number;
  from_ratio?: boolean;
};

export interface NormalizedColumn {
  key: string;
  label: string;
  align: 'left' | 'right';
}

export interface NormalizedResultTable {
  columns: NormalizedColumn[];
  rows: Record<string, string>[];
}

export const DEFAULT_SQL_PLAN_STEPS: PlanStep[] = [
  { id: 'understand', label: 'Understand question', status: 'running' },
  { id: 'sql', label: 'Query comp_financials', status: 'pending' },
  { id: 'visualize', label: 'Build chart', status: 'pending' },
  { id: 'analysis', label: 'Summarize insights', status: 'pending' },
];

// High-contrast accessible palette tuned for #191816 dark surfaces.
const DARK_CHART_PALETTE = [
  '#38BDF8', // sky
  '#F04A32', // vermilion (site accent)
  '#34D399', // emerald
  '#FBBF24', // amber
  '#A78BFA', // violet
  '#FB7185', // rose
  '#2DD4BF', // teal
  '#F97316', // orange
];

const LIGHT_BACKEND_COLORS = new Set([
  '#5470c6',
  '#91cc75',
  '#fac858',
  '#ee6666',
  '#73c0de',
  '#3ba272',
  '#fc8452',
  '#9a60b4',
  '#ea7ccc',
]);

const CHART_TEXT_PRIMARY = '#F1EADF';
const CHART_TEXT_MUTED = '#A8A096';
const CHART_AXIS_LINE = '#37332E';
const CHART_SPLIT_LINE = 'rgba(241, 234, 223, 0.08)';
const CHART_TOOLTIP_BG = '#191816';
const CHART_TOOLTIP_BORDER = '#4A453E';

const isPlainObject = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const toFiniteNumber = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const cleaned = trimmed.replace(/[$,%]/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

/**
 * Format an already-scaled ECharts tooltip number using `value_meta`.
 */
export const formatChartTooltipValue = (
  raw: unknown,
  valueMeta?: SqlValueMeta
): string => {
  const num = toFiniteNumber(raw);
  if (num === null) return raw === null || raw === undefined ? '—' : String(raw);

  const decimals = typeof valueMeta?.decimals === 'number' ? valueMeta.decimals : 1;
  const unit = (valueMeta?.unit ?? '').toLowerCase();
  const suffix = valueMeta?.suffix ?? (unit === 'percentage' ? '%' : '');
  const prefix = valueMeta?.prefix ?? (unit.includes('usd') ? '$' : '');

  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sign}${prefix}${formatted}${suffix}`;
};

const styleAxisForDark = (
  axis: unknown,
  kind: 'x' | 'y',
  isMobile: boolean
): unknown => {
  const applyOne = (item: Record<string, unknown>) => {
    const existingAxisLabel = isPlainObject(item.axisLabel) ? item.axisLabel : {};
    const existingNameStyle = isPlainObject(item.nameTextStyle) ? item.nameTextStyle : {};
    const existingAxisLine = isPlainObject(item.axisLine) ? item.axisLine : {};
    const existingSplitLine = isPlainObject(item.splitLine) ? item.splitLine : {};

    if (kind === 'x') {
      const dataLen = Array.isArray(item.data) ? item.data.length : 0;
      return {
        ...item,
        axisLine: {
          ...existingAxisLine,
          lineStyle: { color: CHART_AXIS_LINE },
        },
        axisTick: {
          lineStyle: { color: CHART_AXIS_LINE },
        },
        axisLabel: {
          ...existingAxisLabel,
          color: CHART_TEXT_MUTED,
          fontSize: isMobile ? 10 : 11,
          rotate: isMobile && dataLen > 5 ? 35 : 0,
          hideOverlap: true,
        },
        splitLine: {
          show: false,
        },
      };
    }

    const hasName = typeof item.name === 'string' && item.name.trim().length > 0;
    return {
      ...item,
      ...(hasName && isMobile
        ? {
            nameLocation: 'end',
            nameGap: 10,
            nameTextStyle: {
              ...existingNameStyle,
              color: CHART_TEXT_MUTED,
              fontSize: 10,
              align: 'left',
            },
          }
        : hasName
          ? {
              nameLocation: item.nameLocation ?? 'middle',
              nameGap: item.nameGap ?? 48,
              nameTextStyle: {
                ...existingNameStyle,
                color: CHART_TEXT_MUTED,
                fontSize: 11,
              },
            }
          : {}),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        ...existingAxisLabel,
        color: CHART_TEXT_MUTED,
        fontSize: isMobile ? 10 : 11,
      },
      splitLine: {
        ...existingSplitLine,
        show: true,
        lineStyle: { color: CHART_SPLIT_LINE, type: 'dashed' },
      },
    };
  };

  if (Array.isArray(axis)) {
    return axis.map((a) => (isPlainObject(a) ? applyOne(a) : a));
  }
  if (isPlainObject(axis)) {
    return applyOne(axis);
  }
  return axis;
};

/**
 * Normalize backend ECharts specs (which default to a white background and dark text)
 * into a high-contrast dark theme that fits the SQL Copilot workspace on desktop & mobile.
 */
export const adaptEChartsForDarkTheme = (
  config: Record<string, unknown>,
  isMobile = false
): Record<string, unknown> => {
  const valueMeta = isPlainObject(config.value_meta)
    ? (config.value_meta as SqlValueMeta)
    : undefined;

  const rawTitle = isPlainObject(config.title) ? config.title : undefined;
  const rawLegend = isPlainObject(config.legend) ? config.legend : undefined;
  const rawTooltip = isPlainObject(config.tooltip) ? config.tooltip : {};
  const rawSeries = Array.isArray(config.series) ? config.series : undefined;

  const isPie =
    rawSeries?.some((s) => isPlainObject(s) && s.type === 'pie') ?? false;

  const hasTitle = Boolean(rawTitle && typeof rawTitle.text === 'string' && rawTitle.text.trim());
  const hasLegend = Boolean(rawLegend);

  const styledTitle = rawTitle
    ? {
        ...rawTitle,
        left: 'center',
        top: 6,
        textStyle: {
          ...(isPlainObject(rawTitle.textStyle) ? rawTitle.textStyle : {}),
          color: CHART_TEXT_PRIMARY,
          fontSize: isMobile ? 12 : 14,
          fontWeight: 600,
          overflow: 'truncate',
          ...(isMobile ? { width: 310 } : {}),
        },
      }
    : undefined;

  const styledLegend = rawLegend
    ? {
        ...rawLegend,
        orient: 'horizontal',
        left: 'center',
        right: undefined,
        top: hasTitle ? 32 : 8,
        itemGap: isMobile ? 12 : 18,
        textStyle: {
          ...(isPlainObject(rawLegend.textStyle) ? rawLegend.textStyle : {}),
          color: '#D6CFC4',
          fontSize: isMobile ? 11 : 12,
        },
      }
    : undefined;

  const styledSeries = rawSeries
    ? rawSeries.map((entry, idx) => {
        if (!isPlainObject(entry)) return entry;
        const itemStyle = isPlainObject(entry.itemStyle) ? entry.itemStyle : {};
        const origColor =
          typeof itemStyle.color === 'string' ? itemStyle.color.toLowerCase() : null;
        const color =
          !origColor || LIGHT_BACKEND_COLORS.has(origColor)
            ? DARK_CHART_PALETTE[idx % DARK_CHART_PALETTE.length]
            : itemStyle.color;

        const baseEntry: Record<string, unknown> = {
          ...entry,
          itemStyle: {
            ...itemStyle,
            color,
          },
        };

        if (entry.type === 'line') {
          baseEntry.lineStyle = {
            ...(isPlainObject(entry.lineStyle) ? entry.lineStyle : {}),
            width: 2.5,
            color,
          };
          baseEntry.symbolSize = isMobile ? 5 : 6;
        } else if (entry.type === 'pie') {
          baseEntry.label = {
            ...(isPlainObject(entry.label) ? entry.label : {}),
            color: CHART_TEXT_PRIMARY,
          };
        }

        return baseEntry;
      })
    : config.series;

  const topGridOffset = isPie
    ? undefined
    : hasTitle && hasLegend
      ? isMobile
        ? 74
        : 68
      : hasTitle || hasLegend
        ? 48
        : 24;

  const styledGrid = isPie
    ? config.grid
    : {
        left: isMobile ? 12 : 58,
        right: isMobile ? 14 : 24,
        top: topGridOffset,
        bottom: isMobile ? 28 : 24,
        containLabel: true,
      };

  const tooltip: Record<string, unknown> = {
    ...rawTooltip,
    trigger: (rawTooltip.trigger as string) || (isPie ? 'item' : 'axis'),
    backgroundColor: CHART_TOOLTIP_BG,
    borderColor: CHART_TOOLTIP_BORDER,
    borderWidth: 1,
    textStyle: {
      ...(isPlainObject(rawTooltip.textStyle) ? rawTooltip.textStyle : {}),
      color: CHART_TEXT_PRIMARY,
      fontSize: 12,
    },
    ...(valueMeta
      ? {
          valueFormatter: (value: unknown) =>
            formatChartTooltipValue(value, valueMeta),
        }
      : {}),
  };

  return {
    ...config,
    animationDuration: 450,
    color: DARK_CHART_PALETTE,
    backgroundColor: 'transparent',
    textStyle: {
      ...(isPlainObject(config.textStyle) ? config.textStyle : {}),
      color: CHART_TEXT_PRIMARY,
      fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
    },
    ...(styledTitle ? { title: styledTitle } : {}),
    ...(styledLegend ? { legend: styledLegend } : {}),
    ...(config.xAxis ? { xAxis: styleAxisForDark(config.xAxis, 'x', isMobile) } : {}),
    ...(config.yAxis ? { yAxis: styleAxisForDark(config.yAxis, 'y', isMobile) } : {}),
    ...(styledGrid ? { grid: styledGrid } : {}),
    tooltip,
    series: styledSeries,
  };
};

// ---------------- Compact Result Table Formatting ----------------

const ACRONYMS: Record<string, string> = {
  eps: 'EPS',
  cfo: 'CFO',
  cfi: 'CFI',
  cff: 'CFF',
  fcf: 'FCF',
  capex: 'CapEx',
  rnd: 'R&D',
  sga: 'SG&A',
  yoy: 'YoY',
  qoq: 'QoQ',
  usd: 'USD',
  ebitda: 'EBITDA',
  pct: '%',
};

export const formatColumnHeader = (raw: string): string => {
  const lower = raw.toLowerCase();
  if (lower === 'ticker') return 'Ticker';
  if (lower === 'period') return 'Period';
  if (lower === 'calendar_year' || lower === 'year') return 'Year';
  if (lower === 'calendar_quarter' || lower === 'quarter') return 'Quarter';
  if (lower === 'metric') return 'Metric';

  return raw
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => {
      const pLower = part.toLowerCase();
      if (ACRONYMS[pLower]) return ACRONYMS[pLower];
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
};

export const formatPeriodLabel = (record: Record<string, unknown>): string | null => {
  if (typeof record.period === 'string' && record.period.trim()) {
    return record.period.trim();
  }

  const yearNum = toFiniteNumber(record.calendar_year ?? record.year);
  if (yearNum === null) return null;
  const yearStr = String(Math.round(yearNum));

  const rawQuarter = record.calendar_quarter;
  if (typeof rawQuarter === 'string' && rawQuarter.trim()) {
    const q = rawQuarter.trim().toUpperCase();
    if (q === 'FY' || q === 'ANNUAL') return `FY ${yearStr}`;
    return q.startsWith('Q') ? `${yearStr} ${q}` : `${yearStr} ${q}`;
  }

  const quarterNum = toFiniteNumber(record.calendar_quarter_num);
  if (quarterNum !== null && quarterNum >= 1 && quarterNum <= 4) {
    return `${yearStr} Q${Math.round(quarterNum)}`;
  }

  // Annual / FY row when calendar_quarter_num is NULL
  if ('calendar_quarter_num' in record || 'calendar_quarter' in record) {
    return `FY ${yearStr}`;
  }

  return yearStr;
};

export const formatCompactCurrency = (num: number): string => {
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(1)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(2)}`;
};

export const formatCompactCount = (num: number): string => {
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(1)}T`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M`;
  if (Number.isInteger(num)) return num.toLocaleString('en-US');
  return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
};

type SemanticKind = 'year' | 'quarter_num' | 'percent' | 'eps' | 'currency' | 'shares' | 'count' | 'generic';

const inferColumnKind = (
  colName: string,
  metricHint: string,
  valueMeta?: SqlValueMeta
): SemanticKind => {
  const col = colName.toLowerCase();
  const combined = `${col} ${metricHint.toLowerCase()}`;

  if (col === 'calendar_year' || col === 'year') return 'year';
  if (col === 'calendar_quarter_num' || col === 'quarter_num') return 'quarter_num';

  if (
    /margin|growth|pct|percent|share|intensity|rate|%/.test(col) ||
    (col === 'value' && /margin|growth|pct|percent|share|intensity|rate|%/.test(metricHint.toLowerCase()))
  ) {
    return 'percent';
  }

  if (/\beps\b|per_share|per share/.test(combined)) {
    return 'eps';
  }

  if (/shares/.test(combined)) {
    return 'shares';
  }

  if (/^(rank|count|row_count|quarters|years)$/.test(col)) {
    return 'count';
  }

  if (
    /revenue|sales|income|profit|cash|cfo|cfi|cff|capex|fcf|asset|liabilit|equity|debt|expense|cost|ebitda|sga|rnd|r&d|dividend|repurchase|usd|amount/.test(
      combined
    )
  ) {
    return 'currency';
  }

  if (col === 'value' && valueMeta?.unit) {
    const unit = valueMeta.unit.toLowerCase();
    if (unit === 'percentage') return 'percent';
    if (unit.includes('usd')) return 'currency';
  }

  return 'generic';
};

export const formatTableCellValue = (
  raw: unknown,
  colName: string,
  record: Record<string, unknown>,
  options?: { valueMeta?: SqlValueMeta; scaleRatioToPercent?: boolean }
): string => {
  if (raw === null || raw === undefined || raw === '') return '—';
  const num = toFiniteNumber(raw);
  if (num === null) return String(raw);

  const metricHint = typeof record.metric === 'string' ? record.metric : '';
  const kind = inferColumnKind(colName, metricHint, options?.valueMeta);

  switch (kind) {
    case 'year':
      return String(Math.round(num));
    case 'quarter_num':
      return `Q${Math.round(num)}`;
    case 'percent': {
      const pct = options?.scaleRatioToPercent ? num * 100 : num;
      return `${pct.toFixed(1)}%`;
    }
    case 'eps': {
      const sign = num < 0 ? '-' : '';
      return `${sign}$${Math.abs(num).toFixed(2)}`;
    }
    case 'currency':
      return formatCompactCurrency(num);
    case 'shares':
      return formatCompactCount(num);
    case 'count':
      return Math.round(num).toLocaleString('en-US');
    case 'generic':
    default: {
      // Large financial values in generic `value` columns default to compact formatting.
      if (Math.abs(num) >= 1e6) {
        return formatCompactCount(num);
      }
      if (Number.isInteger(num)) return num.toLocaleString('en-US');
      return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
  }
};

/**
 * Transform raw SQL result rows & columns into a compact, human-readable table:
 * - Synthesizes a single `Period` column (e.g. `2025 Q3`, `FY 2025`) when year/quarter columns exist
 * - Drops redundant raw `calendar_year` / `calendar_quarter_num` / `calendar_quarter` columns
 * - Formats numeric values human-readably (e.g. `$57.0B`, `45.2%`)
 */
export const normalizeResultTable = (
  data: { rows: unknown[]; columns?: string[] },
  valueMeta?: SqlValueMeta
): NormalizedResultTable => {
  const records = (data.rows || []).filter(isPlainObject);
  if (records.length === 0) {
    return { columns: [], rows: [] };
  }

  const rawCols =
    data.columns && data.columns.length > 0
      ? data.columns
      : Object.keys(records[0]);

  const lowerSet = new Set(rawCols.map((c) => c.toLowerCase()));
  const hasCalendarYear = lowerSet.has('calendar_year');
  const hasQuarterCol =
    lowerSet.has('calendar_quarter') || lowerSet.has('calendar_quarter_num');
  const hasExplicitPeriod = lowerSet.has('period');

  const synthesizePeriod = hasExplicitPeriod || (hasCalendarYear && hasQuarterCol);
  const periodDropCols = new Set(
    synthesizePeriod
      ? ['period', 'calendar_year', 'calendar_quarter_num', 'calendar_quarter']
      : []
  );

  // Build ordered display column descriptors.
  const displayCols: Array<{ key: string; label: string; isPeriod?: boolean }> = [];
  const remainingCols = rawCols.filter((c) => !periodDropCols.has(c.toLowerCase()));

  // Place ticker first if present, then synthesized Period, then remaining columns.
  const tickerCol = remainingCols.find((c) => c.toLowerCase() === 'ticker');
  if (tickerCol) {
    displayCols.push({ key: tickerCol, label: 'Ticker' });
  }
  if (synthesizePeriod) {
    displayCols.push({ key: '__period__', label: 'Period', isPeriod: true });
  }
  for (const col of remainingCols) {
    if (col === tickerCol) continue;
    displayCols.push({ key: col, label: formatColumnHeader(col) });
  }

  // Detect whether any percent column is expressed as 0..1 ratios across all rows.
  const ratioPercentCols = new Set<string>();
  const numericCols = new Set<string>();

  for (const col of displayCols) {
    if (col.isPeriod) continue;
    let numericCount = 0;
    let maxAbs = 0;
    let nonZeroCount = 0;

    for (const rec of records) {
      const n = toFiniteNumber(rec[col.key]);
      if (n !== null) {
        numericCount++;
        const abs = Math.abs(n);
        if (abs > maxAbs) maxAbs = abs;
        if (abs > 0) nonZeroCount++;
      }
    }

    const colLower = col.key.toLowerCase();
    const isIdLike = colLower === 'ticker' || colLower === 'metric' || colLower === 'calendar_year' || colLower === 'year';
    if (numericCount > 0 && numericCount >= records.length / 2 && !isIdLike) {
      numericCols.add(col.key);
    }

    const isRatioCandidate = /margin|share|intensity|ratio/.test(colLower);
    if (isRatioCandidate && nonZeroCount > 0 && maxAbs <= 1.0) {
      ratioPercentCols.add(col.key);
    }
  }

  const columns: NormalizedColumn[] = displayCols.map((col) => ({
    key: col.key,
    label: col.label,
    align: numericCols.has(col.key) ? 'right' : 'left',
  }));

  const rows: Record<string, string>[] = records.map((rec) => {
    const out: Record<string, string> = {};
    for (const col of displayCols) {
      if (col.isPeriod) {
        out[col.key] = formatPeriodLabel(rec) ?? '—';
      } else {
        out[col.key] = formatTableCellValue(rec[col.key], col.key, rec, {
          valueMeta,
          scaleRatioToPercent: ratioPercentCols.has(col.key),
        });
      }
    }
    return out;
  });

  return { columns, rows };
};

/**
 * Lightly wrap single-line SQL queries onto clause-aligned lines for clean display.
 */
export const formatSqlForDisplay = (sql: string): string => {
  const trimmed = sql.trim();
  if (!trimmed || trimmed.includes('\n')) return trimmed;
  return trimmed
    .replace(/\s+(FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|UNION(?:\s+ALL)?)\b/gi, '\n$1')
    .replace(/\s+(AND|OR)\b/gi, '\n  $1');
};

/**
 * Clean streamed assistant text: remove [SKILL: ...] markers and separate
 * concatenated multi-iteration sentences (e.g. "quarters.The" -> "quarters.\n\nThe").
 */
export const cleanSqlCopilotNarrative = (content: string): string => {
  if (!content) return '';
  return content
    .replace(/\[SKILL:\s*[\w_-]+\]\s*/gi, '')
    .replace(/([.!?])([A-Z][a-z])/g, '$1\n\n$2')
    .trim();
};

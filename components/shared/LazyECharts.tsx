/**
 * Component: LazyECharts — shared Suspense loader for tree-shaken `echarts/core`.
 * Used by: Conversational Analytics MessageBubble and A2UI widgets (MetricChart, PeerComparePanel, CorrelationMatrix, ElementBalanceRadar, ElementBalanceStacked, InteractionGraph, PipelineDag).
 * Invokes: Tree-shaken `echartsCore` for all registered chart types (line, bar, pie, scatter, heatmap, radar, graph) and falls back dynamically to full `echarts` only if an unknown/exotic chart type appears.
 */
import React, { Suspense, lazy, useMemo } from 'react';
import type { EChartsReactProps } from 'echarts-for-react';

const EChartsCoreLazy = lazy(() => import('./echartsCore'));
const EChartsFullLazy = lazy(() => import('./echartsFull'));

const CORE_SERIES_TYPES = new Set([
  'line',
  'bar',
  'pie',
  'heatmap',
  'radar',
  'graph',
]);

const EXOTIC_OPTION_KEYS = [
  'geo',
  'parallel',
  'calendar',
  'polar',
  'singleAxis',
  'timeline',
  'toolbox',
  'dataZoom',
  'dataset',
];

function needsFullECharts(option: unknown): boolean {
  if (!option || typeof option !== 'object') return false;
  const opt = option as Record<string, unknown>;
  for (const key of EXOTIC_OPTION_KEYS) {
    if (opt[key] != null) return true;
  }
  const series = opt.series;
  const list = Array.isArray(series) ? series : series ? [series] : [];
  for (const item of list) {
    if (item && typeof item === 'object') {
      const s = item as Record<string, unknown>;
      if (typeof s.type === 'string' && !CORE_SERIES_TYPES.has(s.type)) {
        return true;
      }
      if (s.markLine != null || s.markArea != null) {
        return true;
      }
    }
  }
  return false;
}

type LazyEChartsProps = EChartsReactProps & {
  fallbackHeight?: number | string;
  fallback?: React.ReactNode;
};

const buildSkeleton = (
  fallback: React.ReactNode | undefined,
  fallbackHeight: number | string,
  style: React.CSSProperties | undefined,
) => {
  if (fallback) return fallback;
  const heightValue =
    typeof fallbackHeight === 'number' ? `${fallbackHeight}px` : fallbackHeight;
  return (
    <div
      style={{
        height: heightValue,
        width: style?.width ?? '100%',
        background:
          'linear-gradient(120deg, rgba(148,163,184,0.12) 0%, rgba(148,163,184,0.08) 40%, rgba(148,163,184,0.12) 80%)',
        border: '1px solid rgba(148, 163, 184, 0.15)',
        borderRadius: '12px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          animation: 'pulse 1.6s ease-in-out infinite',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 50%, transparent 100%)',
          opacity: 0.6,
        }}
      />
      <style>
        {`@keyframes pulse { 0% { transform: translateX(-30%); } 100% { transform: translateX(130%); } }`}
      </style>
    </div>
  );
};

const LazyECharts: React.FC<LazyEChartsProps> = ({
  fallbackHeight = 320,
  fallback,
  style,
  ...rest
}) => {
  const skeleton = useMemo(
    () => buildSkeleton(fallback, fallbackHeight, style),
    [fallback, fallbackHeight, style],
  );
  const useFull = useMemo(() => needsFullECharts(rest.option), [rest.option]);

  return (
    <Suspense fallback={skeleton}>
      {useFull ? (
        <EChartsFullLazy {...rest} style={style} />
      ) : (
        <EChartsCoreLazy {...rest} style={style} />
      )}
    </Suspense>
  );
};

export default LazyECharts;

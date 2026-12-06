import React from 'react';
import ReactEChartsCore from 'echarts-for-react/lib/core';
import type { EChartsReactProps } from 'echarts-for-react';
import * as echarts from 'echarts/core';
import {
  LineChart,
  BarChart,
  PieChart,
  HeatmapChart,
  RadarChart,
  GraphChart,
} from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  TitleComponent,
  LegendComponent,
  VisualMapComponent,
  MarkPointComponent,
  RadarComponent,
} from 'echarts/components';
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers';

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  HeatmapChart,
  RadarChart,
  GraphChart,
  GridComponent,
  TooltipComponent,
  TitleComponent,
  LegendComponent,
  VisualMapComponent,
  MarkPointComponent,
  RadarComponent,
  CanvasRenderer,
  SVGRenderer,
]);

const EChartsCoreWrapper: React.FC<EChartsReactProps> = (props) => (
  <ReactEChartsCore {...props} echarts={echarts} />
);

export default EChartsCoreWrapper;

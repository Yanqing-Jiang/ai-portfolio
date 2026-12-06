import React from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsReactProps } from 'echarts-for-react';

const EChartsFullWrapper: React.FC<EChartsReactProps> = (props) => (
  <ReactECharts {...props} />
);

export default EChartsFullWrapper;

// The ECharts build the site ships: only the charts and components its renderers use
// (static/js/viz/), bundled by scripts/vendor.mjs into static/js/vendor/echarts.min.js as the
// global `echarts`. A renderer that needs another chart type adds it here.
// untested-begin: bundled by esbuild into static/js/vendor/echarts.min.js and run in the page, never under Node; the browser audit draws every chart through it
import * as echarts from 'echarts/core';
import { BarChart, GraphChart, LineChart, SankeyChart, ScatterChart, SunburstChart, TreemapChart } from 'echarts/charts';
import { AriaComponent, DataZoomComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([BarChart, GraphChart, LineChart, SankeyChart, ScatterChart, SunburstChart, TreemapChart, AriaComponent, DataZoomComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);
globalThis.echarts = echarts;
// untested-end

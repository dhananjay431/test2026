import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import { GridComponent, MarkPointComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([BarChart, LineChart, PieChart, GridComponent, MarkPointComponent, TooltipComponent, CanvasRenderer]);

/* ---------- Theme colors ---------- */

// resolve a Dashdark token (hex, color-mix, …) to rgba() so ECharts can use and blend it
const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const color = (name, alpha = 1) => {
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${((a / 255) * alpha).toFixed(3)})`;
};

const t = {
  font: getComputedStyle(document.body).fontFamily,
  text: color('text-color-default'),
  subtle: color('text-color-subtle'),
  bg: color('background-color-subtle'),
  primary: color('color-primary'),
  secondary: color('color-secondary'),
  info: color('color-info'),
};

const charts = [];
const mount = (id, option) => {
  const el = document.getElementById(id);
  if (!el) return null;
  const chart = echarts.init(el, null, { renderer: 'canvas' });
  chart.setOption(option);
  charts.push(chart);
  return chart;
};
window.addEventListener('resize', () => charts.forEach((chart) => chart.resize()));

const fade = (rgba, from, to = 0) => ({
  type: 'linear',
  x: 0,
  y: 0,
  x2: 0,
  y2: 1,
  colorStops: [
    { offset: 0, color: rgba.replace(/[\d.]+\)$/, `${from})`) },
    { offset: 1, color: rgba.replace(/[\d.]+\)$/, `${to})`) },
  ],
});

/*
 * The design spaces its y-axis ticks evenly even though the values aren't (0, 25K, 50K, 100K, …).
 * `stepScale` maps real values onto that tick ladder, so the chart reads exactly like the design
 * while the data (and the tooltip) stay real numbers.
 */
const stepScale = (ticks) => ({
  ticks,
  toPos(value) {
    for (let i = 1; i < ticks.length; i++) {
      if (value <= ticks[i]) return i - 1 + (value - ticks[i - 1]) / (ticks[i] - ticks[i - 1]);
    }
    return ticks.length - 1;
  },
  fromPos(pos) {
    const i = Math.max(0, Math.min(ticks.length - 2, Math.floor(pos)));
    return ticks[i] + (pos - i) * (ticks[i + 1] - ticks[i]);
  },
});

const axisText = { color: t.subtle, fontFamily: t.font, fontSize: 12 };

/* ---------- Total revenue ---------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const revenueScale = stepScale([0, 25, 50, 100, 150, 200, 250]);

/*
 * Curve shapes, traced from the design as [month, tick position] (0 = Jan, 1 = Feb, …; tick 3 = 100K).
 * They're drawn through a centripetal Catmull-Rom spline and sampled on a fine month grid, which
 * flows smoothly without the kinks or overshoot ECharts' own smoothing makes on uneven points.
 */
const revenueShape = [
  [-0.4, 0],
  [0.6, 0.12],
  [1.6, 0.6],
  [2.6, 1.6],
  [3.6, 2.45],
  [4.7, 2.95],
  [5.8, 3.05],
  [6.8, 3.3],
  [7.8, 3.85],
  [8.8, 4.5],
  [9.8, 5.05],
  [10.8, 5.38],
  [11.8, 5.47],
];
const expensesShape = [
  [-0.4, 1.2],
  [0.3, 1.5],
  [1.1, 1.0],
  [1.9, 0.62],
  [2.9, 1.3],
  [3.9, 2.42],
  [4.9, 2.25],
  [5.9, 2.3],
  [6.6, 2.65],
  [7.25, 3.65],
  [7.8, 4.2],
  [8.35, 3.8],
  [9.0, 2.85],
  [9.7, 2.1],
  [10.4, 1.95],
  [11.1, 2.2],
  [11.8, 2.6],
];

// centripetal Catmull-Rom through the points, then resampled at fixed x steps
const STEP = 0.05;
const GRID = Array.from({ length: Math.round((11.8 + 0.4) / STEP) + 1 }, (_, i) => +(-0.4 + i * STEP).toFixed(2));
function spline(points) {
  const pts = [points[0], ...points, points.at(-1)];
  const dense = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const knot = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 1e-4);
    const t1 = knot(p0, p1),
      t2 = t1 + knot(p1, p2),
      t3 = t2 + knot(p2, p3);
    for (let s = 0; s <= 24; s++) {
      const t = t1 + ((t2 - t1) * s) / 24;
      const lerp = (a, b, ta, tb) => a.map((v, k) => ((tb - t) * v + (t - ta) * b[k]) / (tb - ta));
      const a1 = lerp(p0, p1, 0, t1),
        a2 = lerp(p1, p2, t1, t2),
        a3 = lerp(p2, p3, t2, t3);
      const b1 = lerp(a1, a2, 0, t2),
        b2 = lerp(a2, a3, t1, t3);
      dense.push(lerp(b1, b2, t1, t2));
    }
  }
  // read y at each grid x from the dense polyline
  let j = 0;
  return GRID.map((x) => {
    while (j < dense.length - 2 && dense[j + 1][0] < x) j++;
    const [[xa, ya], [xb, yb]] = [dense[j], dense[j + 1]];
    return [x, xb === xa ? ya : ya + ((yb - ya) * (x - xa)) / (xb - xa)];
  });
}
const revenueLine = spline(revenueShape);
const expensesLine = spline(expensesShape);
const valueAt = (line, x) =>
  revenueScale.fromPos(line[Math.max(0, Math.min(line.length - 1, Math.round((x + 0.4) / STEP)))][1]);

const money = (k) => `$${k.toFixed(1)}k`;

mount('revenue-chart', {
  textStyle: { fontFamily: t.font },
  grid: { left: 8, right: 8, top: 10, bottom: 4, containLabel: true },
  xAxis: {
    type: 'value',
    min: -0.4,
    max: 11.8,
    interval: 1,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    // the lines run a little past Jan and Dec, so place the month labels explicitly
    axisLabel: { ...axisText, margin: 22, customValues: MONTHS.map((_, i) => i), formatter: (v) => MONTHS[v] ?? '' },
  },
  yAxis: {
    type: 'value',
    min: 0,
    max: 6,
    interval: 1,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { ...axisText, margin: 20, formatter: (v) => `${revenueScale.ticks[v]}K` },
  },
  tooltip: {
    trigger: 'axis',
    confine: true,
    axisPointer: { type: 'none' },
    backgroundColor: color('background-color-subtle', 0.92),
    borderWidth: 0,
    padding: [12, 16],
    // float the card above the hovered point, like the design
    position: (point, _params, _el, _rect, size) => [
      point[0] - size.contentSize[0] / 2,
      point[1] - size.contentSize[1] - 22,
    ],
    extraCssText: 'border-radius:8px;box-shadow:0 20px 40px rgba(1,5,17,.45);backdrop-filter:blur(6px);',
    formatter(params) {
      const x = params[0].value[0];
      if (x < 0 || x > 11.5) return '';
      const value = valueAt(revenueLine, x);
      const prev = valueAt(revenueLine, x - 1) || value;
      const change = ((value - prev) / prev) * 100;
      const up = change >= 0;
      const tone = up ? 'success' : 'danger';
      const month = Math.floor(x + 0.5);
      const day = Math.min(28, Math.max(1, Math.round((x + 0.5 - month) * 30)));
      return `<div style="font-family:${t.font}">
        <div style="display:flex;align-items:center;gap:6px">
          <span style="font-size:18px;color:${t.text}">${money(value)}</span>
          <span class="badge badge-subtle-${tone}">${Math.abs(change).toFixed(1)}% ${up ? '↗' : '↘'}</span>
        </div>
        <div style="margin-top:4px;font-size:12px;color:${t.subtle}">${MONTHS_LONG[month]} ${day}, 2024 · Expenses ${money(valueAt(expensesLine, x))}</div>
      </div>`;
    },
  },
  series: [
    {
      name: 'Expenses',
      type: 'line',
      symbol: 'none',
      data: expensesLine,
      lineStyle: { width: 2, color: t.info, cap: 'round' },
      areaStyle: { color: fade(t.info, 0.16) },
      markPoint: {
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: t.info },
        label: { show: false },
        data: [{ coord: expensesLine.at(-1) }],
      },
      z: 2,
    },
    {
      name: 'Revenue',
      type: 'line',
      showSymbol: false,
      symbol: 'circle',
      symbolSize: 12,
      data: revenueLine,
      itemStyle: { color: t.bg, borderColor: t.primary, borderWidth: 1.5 },
      lineStyle: { width: 2, color: t.primary, cap: 'round' },
      areaStyle: { color: fade(color('color-secondary'), 0.2, 0.02) },
      emphasis: { scale: false },
      markPoint: {
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: t.primary, borderWidth: 0 },
        label: { show: false },
        data: [{ coord: revenueLine.at(-1) }],
      },
      z: 3,
    },
  ],
});

/* ---------- Total profit: bars per hour ---------- */

const profit = [
  96, 78, 96, 59, 86, 26, 78, 112, 95, 68, 112, 82, 99, 48, 80, 61, 99, 81, 62, 107, 82, 95, 48, 90, 82, 106,
];
const HOUR_LABELS = { 0: '12 AM', 8: '8 AM', 17: '4 PM', 25: '11 PM' };

mount('profit-chart', {
  grid: { left: 0, right: 0, top: 4, bottom: 0, containLabel: true },
  xAxis: {
    type: 'category',
    data: profit.map((_, i) => HOUR_LABELS[i] ?? ''),
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { ...axisText, fontSize: 10, margin: 14, interval: (i) => i in HOUR_LABELS },
  },
  yAxis: { type: 'value', show: false, max: 115 },
  tooltip: {
    trigger: 'item',
    confine: true,
    backgroundColor: t.bg,
    borderWidth: 0,
    padding: [6, 10],
    textStyle: { color: t.text, fontFamily: t.font, fontSize: 12 },
    formatter: (p) => `$${(p.value * 0.06).toFixed(1)}K`,
  },
  series: [
    {
      type: 'bar',
      barWidth: 4,
      data: profit.map((value, i) => ({ value, itemStyle: { color: i % 2 ? t.info : t.primary } })),
      itemStyle: { borderRadius: [2, 2, 0, 0] },
    },
  ],
});

/* ---------- Total sessions ---------- */

const sessionScale = stepScale([0, 100, 250, 500]);
// [position across the day 0–1, sessions]
const sessions = [
  [0, 15],
  [0.07, 37],
  [0.115, 100],
  [0.18, 50],
  [0.23, 138],
  [0.3, 75],
  [0.4, 45],
  [0.49, 133],
  [0.56, 375],
  [0.67, 40],
  [0.79, 40],
  [0.87, 138],
  [0.93, 45],
  [1, 10],
];

mount('sessions-chart', {
  grid: { left: 0, right: 0, top: 6, bottom: 0, containLabel: true },
  xAxis: {
    type: 'value',
    min: 0,
    max: 1,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: {
      ...axisText,
      fontSize: 10,
      margin: 14,
      customValues: [0.07, 0.37, 0.67, 0.96],
      formatter: (v) => ({ 0.07: '12 AM', 0.37: '8 AM', 0.67: '4 PM', 0.96: '11 PM' })[v] ?? '',
    },
  },
  yAxis: {
    type: 'value',
    min: 0,
    max: 3,
    interval: 1,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { ...axisText, fontSize: 10, margin: 14, formatter: (v) => sessionScale.ticks[v] },
  },
  tooltip: {
    trigger: 'axis',
    confine: true,
    axisPointer: { type: 'none' },
    backgroundColor: t.bg,
    borderWidth: 0,
    padding: [6, 10],
    textStyle: { color: t.text, fontFamily: t.font, fontSize: 12 },
    formatter: ([p]) => `${sessions[p.dataIndex][1]} sessions`,
  },
  series: [
    {
      type: 'line',
      data: sessions.map(([x, v]) => [x, sessionScale.toPos(v)]),
      showSymbol: false,
      symbol: 'circle',
      symbolSize: 7,
      itemStyle: { color: t.primary },
      lineStyle: { width: 1.5, color: t.primary },
    },
  ],
});

/* ---------- Users by device: half donut ---------- */

const deviceEl = document.getElementById('device-chart');
const devices = [
  { name: 'Desktop users', value: 15624, color: t.primary },
  { name: 'Phone app users', value: 5546, color: t.secondary },
  { name: 'Laptop users', value: 2478, color: t.info },
];
const deviceRadius = () => {
  const r = deviceEl.clientWidth / 2;
  return [r - 13, r];
};
const deviceChart = mount('device-chart', {
  series: [
    {
      type: 'pie',
      startAngle: 180,
      endAngle: 0,
      center: ['50%', '100%'],
      radius: deviceRadius(),
      padAngle: 1.2,
      silent: true,
      label: { show: false },
      data: devices.map((d) => ({ name: d.name, value: d.value, itemStyle: { color: d.color } })),
    },
  ],
});
if (deviceChart) {
  new ResizeObserver(() => deviceChart.setOption({ series: [{ radius: deviceRadius() }] })).observe(deviceEl);
}

/* ---------- Date pickers ---------- */

document.addEventListener('click', (event) => {
  const option = event.target.closest('[data-select-option]');
  if (!option) return;
  const dropdown = option.closest('.dropdown');
  dropdown.querySelector('[data-select-label]').textContent = option.textContent;
  dropdown.querySelectorAll('[data-select-option]').forEach((o) => o.classList.toggle('active', o === option));
});

/* ---------- Recent orders: row selection ---------- */

const table = document.querySelector('[data-orders]');
if (table) {
  const all = table.querySelector('[data-orders-all]');
  const rows = () => [...table.querySelectorAll('tbody input[type="checkbox"]')];
  const sync = () => {
    const boxes = rows();
    const checked = boxes.filter((box) => box.checked).length;
    boxes.forEach((box) => box.closest('tr').classList.toggle('table-active', box.checked));
    all.checked = checked === boxes.length;
    all.indeterminate = checked > 0 && checked < boxes.length;
  };
  table.addEventListener('change', (event) => {
    if (event.target === all) rows().forEach((box) => (box.checked = all.checked));
    sync();
  });
  sync();
}

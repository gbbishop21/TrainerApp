const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
  path.join(__dirname, "../public/js/progress-tracker.js"),
  "utf8",
);

function renderTracker(lifts, renderChart = false) {
  const chartElements = {
    guide: { setAttribute() {}, hidden: true },
    focus: { innerHTML: "" },
    tooltip: { innerHTML: "", hidden: true },
  };
  const svg = {
    querySelector(selector) {
      if (selector === ".chart-guide") return chartElements.guide;
      if (selector === ".chart-focus") return chartElements.focus;
      return null;
    },
    addEventListener() {},
  };
  const chart = {
    clientWidth: 640,
    innerHTML: "",
    querySelector(selector) {
      if (selector === "svg") return svg;
      if (selector === ".chart-tooltip") return chartElements.tooltip;
      return null;
    },
  };
  const root = {
    innerHTML: "",
    addEventListener() {},
    querySelector(selector) {
      if (renderChart && selector === '[data-chart="prs"]') return chart;
      return null;
    },
  };
  const context = vm.createContext({
    escapeHtml: (value) => String(value ?? ""),
    formatDate: (value) => String(value).slice(0, 10),
    formatWeight: (value) => `${Number(value)} kg`,
    getWeightUnit: () => "kg",
    toDisplayWeight: Number,
  });

  vm.runInContext(`${source}\nglobalThis.mountProgressTracker = mountProgressTracker;`, context);
  context.mountProgressTracker(root).update({ logs: [], lifts });
  return { html: root.innerHTML, chartHtml: chart.innerHTML };
}

test("PR tracker only shows rep counts prescribed in workouts", () => {
  const { html } = renderTracker([
    {
      id: 1,
      date: "2026-10-01",
      exercise_name: "Back squat",
      reps: 8,
      pr_reps: 8,
      weight_kg: 100,
      source: "session",
    },
    {
      id: 2,
      date: "2026-10-08",
      exercise_name: "Back squat",
      reps: 9,
      pr_reps: 8,
      weight_kg: 110,
      source: "session",
    },
    {
      id: 3,
      date: "2026-10-15",
      exercise_name: "Back squat",
      reps: 5,
      pr_reps: 8,
      weight_kg: 120,
      source: "session",
    },
    {
      id: 4,
      date: "2026-10-22",
      exercise_name: "Back squat",
      reps: 10,
      pr_reps: 10,
      weight_kg: 90,
      source: "session",
    },
    {
      id: 5,
      date: "2026-10-25",
      exercise_name: "Back squat",
      reps: 1,
      pr_reps: 1,
      weight_kg: 125,
      source: "logged",
    },
  ]);

  assert.match(html, /data-pr-reps="8"/);
  assert.match(html, /data-pr-reps="10"/);
  assert.doesNotMatch(html, /data-pr-reps="(?:1|5|9)"/);
  assert.match(html, /<td>8 reps<\/td>/);
  assert.match(html, /<td>10 reps<\/td>/);
  assert.doesNotMatch(html, /<td>9 reps<\/td>/);
  assert.match(html, /<td>8 reps<\/td><td><strong>110 kg<\/strong>/);
  assert.doesNotMatch(html, /<td>8 reps<\/td><td><strong>120 kg/);
});

test("PR chart renders series for the available prescribed rep targets", () => {
  const { chartHtml } = renderTracker([
    {
      id: 1,
      date: "2026-10-01",
      exercise_name: "Back squat",
      reps: 8,
      pr_reps: 8,
      weight_kg: 100,
      source: "session",
    },
    {
      id: 2,
      date: "2026-10-08",
      exercise_name: "Back squat",
      reps: 10,
      pr_reps: 10,
      weight_kg: 90,
      source: "session",
    },
  ], true);

  assert.match(chartHtml, /8-rep PR/);
  assert.match(chartHtml, /10-rep PR/);
});

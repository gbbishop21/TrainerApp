// Progress tracker shared by the client and trainer dashboards: an interactive
// body-weight chart and a personal-record (PR) tracker. Needs dashboard-common.js.
//
const PR_COLORS = ["#4f8cff", "#6ee7b7", "#fcd34d", "#a78bfa", "#f472b6"];
const DAY_MS = 24 * 60 * 60 * 1000;

function exerciseKey(name) {
  return String(name || "").trim().toLowerCase();
}

function dateMs(date) {
  return Date.parse(`${String(date).slice(0, 10)}T00:00:00Z`);
}

function shortDate(date, withYear = false) {
  return new Date(dateMs(date)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

// Groups lifts by exercise, keeping the most recently used spelling of the name.
function groupLiftsByExercise(lifts) {
  const groups = new Map();
  for (const lift of lifts) {
    const key = exerciseKey(lift.exercise_name);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { key, name: lift.exercise_name, lifts: [] });
    const group = groups.get(key);
    group.name = lift.exercise_name;
    group.lifts.push(lift);
  }
  return groups;
}

// Heaviest lift that meets the prescribed rep target (earliest wins a tie).
function bestLift(lifts, targetReps) {
  return lifts
    .filter((lift) => lift.pr_reps === targetReps && lift.reps >= targetReps)
    .reduce((best, lift) => (!best || lift.weight_kg > best.weight_kg ? lift : best), null);
}

function availableRepTargets(lifts) {
  return [...new Set(
    lifts
      .filter((lift) => lift.source === "session" && Number.isInteger(lift.pr_reps) && lift.pr_reps > 0)
      .map((lift) => lift.pr_reps),
  )].sort((a, b) => a - b);
}

// Each time the prescribed-rep PR improved, oldest first; one point per day.
function prMilestones(lifts, targetReps) {
  const milestones = [];
  let best = 0;
  for (const lift of [...lifts].sort((a, b) => a.date.localeCompare(b.date))) {
    if (lift.pr_reps !== targetReps || lift.reps < targetReps || lift.weight_kg <= best) continue;
    best = lift.weight_kg;
    const last = milestones[milestones.length - 1];
    if (last && last.date === lift.date) milestones.pop();
    milestones.push(lift);
  }
  return milestones;
}

// Epley estimate; only meaningful for sets of 12 reps or fewer.
function estimatedOneRepMax(lifts) {
  return lifts
    .filter((lift) => lift.reps <= 12)
    .map((lift) => ({ ...lift, estimate: lift.reps === 1 ? lift.weight_kg : lift.weight_kg * (1 + lift.reps / 30) }))
    .reduce((best, lift) => (!best || lift.estimate > best.estimate ? lift : best), null);
}

function liftLabel(lift) {
  return `${formatWeight(lift.weight_kg)} × ${lift.reps}`;
}

/* ---------- Interactive line chart ---------- */

function niceStep(range) {
  const raw = range / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => step >= raw) || raw;
}

// series: [{ label, color, step, points: [{ date, value, detail }] }] with values in display units.
// Hover, tap, or use the arrow keys to read the values on each date.
function renderLineChart(container, { series, formatValue, ariaLabel }) {
  // Draw at the container's real width (when known) so labels stay legible on phones.
  const W = Math.round(Math.min(Math.max(container.clientWidth || 640, 300), 640));
  const H = W < 480 ? 220 : 260;
  const M = { top: 16, right: 18, bottom: 34, left: W < 480 ? 44 : 56 };
  const visible = series.filter((item) => item.points.length);
  const dates = [...new Set(visible.flatMap((item) => item.points.map((point) => point.date)))].sort();
  if (!dates.length) {
    container.innerHTML = "";
    return;
  }

  let xMin = dateMs(dates[0]);
  let xMax = dateMs(dates[dates.length - 1]);
  if (xMax - xMin < 7 * DAY_MS) {
    xMin -= 3 * DAY_MS;
    xMax += 3 * DAY_MS;
  }
  const values = visible.flatMap((item) => item.points.map((point) => point.value));
  let yMin = Math.min(...values);
  let yMax = Math.max(...values);
  const pad = Math.max((yMax - yMin) * 0.12, 2);
  yMin -= pad;
  yMax += pad;
  const step = niceStep(yMax - yMin);
  yMin = Math.floor(yMin / step) * step;
  yMax = Math.ceil(yMax / step) * step;

  const x = (date) => M.left + ((dateMs(date) - xMin) / (xMax - xMin)) * (W - M.left - M.right);
  const y = (value) => H - M.bottom - ((value - yMin) / (yMax - yMin)) * (H - M.top - M.bottom);

  const yTicks = [];
  for (let tick = yMin; tick <= yMax + step / 2; tick += step) yTicks.push(tick);
  const xTickCount = Math.min(dates.length, W < 480 ? 3 : 5);
  const xTicks = Array.from({ length: xTickCount }, (_, i) =>
    new Date(xMin + ((xMax - xMin) * (i + (xTickCount === 1 ? 0.5 : 0))) / Math.max(xTickCount - 1, 1)).toISOString().slice(0, 10),
  );

  const linePath = (item) =>
    item.points
      .map((point, i) => {
        if (i === 0) return `M${x(point.date).toFixed(1)},${y(point.value).toFixed(1)}`;
        return item.step
          ? `H${x(point.date).toFixed(1)}V${y(point.value).toFixed(1)}`
          : `L${x(point.date).toFixed(1)},${y(point.value).toFixed(1)}`;
      })
      .join("") + (item.step ? `H${x(dates[dates.length - 1]).toFixed(1)}` : "");

  container.innerHTML = `
    <div class="chart-wrap">
      <svg class="line-chart" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${escapeHtml(ariaLabel)}">
        <g class="chart-grid">
          ${yTicks.map((tick) => `<line x1="${M.left}" x2="${W - M.right}" y1="${y(tick)}" y2="${y(tick)}" />`).join("")}
        </g>
        <g class="chart-axis">
          ${yTicks.map((tick) => `<text x="${M.left - 8}" y="${y(tick) + 4}" text-anchor="end">${escapeHtml(formatValue(tick, true))}</text>`).join("")}
          ${xTicks.map((date) => `<text x="${x(date)}" y="${H - 10}" text-anchor="middle">${escapeHtml(shortDate(date))}</text>`).join("")}
        </g>
        ${visible
          .map(
            (item) => `
              <g class="chart-series" style="color:${item.color}">
                <path d="${linePath(item)}" />
                ${item.points.map((point) => `<circle cx="${x(point.date)}" cy="${y(point.value)}" r="4" />`).join("")}
              </g>`,
          )
          .join("")}
        <line class="chart-guide" y1="${M.top}" y2="${H - M.bottom}" hidden />
        <g class="chart-focus"></g>
        <rect class="chart-hit" x="${M.left}" y="${M.top}" width="${W - M.left - M.right}" height="${H - M.top - M.bottom}" />
      </svg>
      <div class="chart-tooltip" role="status" aria-live="polite" hidden></div>
    </div>`;

  const svg = container.querySelector("svg");
  const guide = svg.querySelector(".chart-guide");
  const focus = svg.querySelector(".chart-focus");
  const tooltip = container.querySelector(".chart-tooltip");
  let activeIndex = -1;

  // Value of a series on a date: the point on that date, or for step (PR) series the record standing at that date.
  const valueAt = (item, date) => {
    const exact = item.points.find((point) => point.date === date);
    if (exact || !item.step) return exact ? { ...exact, isNew: true } : null;
    const standing = [...item.points].reverse().find((point) => point.date < date);
    return standing ? { ...standing, isNew: false } : null;
  };

  const show = (index) => {
    activeIndex = Math.max(0, Math.min(dates.length - 1, index));
    const date = dates[activeIndex];
    const px = x(date);
    guide.setAttribute("x1", px);
    guide.setAttribute("x2", px);
    guide.hidden = false;
    const rows = visible
      .map((item) => ({ item, point: valueAt(item, date) }))
      .filter((row) => row.point);
    focus.innerHTML = rows
      .filter((row) => row.point.date === date)
      .map((row) => `<circle cx="${px}" cy="${y(row.point.value)}" r="7" style="color:${row.item.color}" />`)
      .join("");
    tooltip.innerHTML = `
      <strong>${escapeHtml(shortDate(date, true))}</strong>
      ${rows
        .map(
          (row) => `
            <span class="tooltip-row">
              <i style="background:${row.item.color}"></i>${escapeHtml(row.item.label)}:
              <b>${escapeHtml(formatValue(row.point.value))}</b>
              ${row.point.detail ? `<span class="muted">${escapeHtml(row.point.detail)}</span>` : ""}
              ${row.item.step ? (row.point.isNew ? '<span class="tooltip-new">New PR</span>' : '<span class="muted">(standing)</span>') : ""}
            </span>`,
        )
        .join("")}`;
    tooltip.hidden = false;
    const box = svg.getBoundingClientRect();
    const left = (px / W) * box.width;
    tooltip.style.left = `${Math.min(Math.max(left, 90), box.width - 90)}px`;
  };

  const hide = () => {
    guide.hidden = true;
    focus.innerHTML = "";
    tooltip.hidden = true;
  };

  const nearestIndex = (clientX) => {
    const box = svg.getBoundingClientRect();
    const svgX = ((clientX - box.left) / box.width) * W;
    let best = 0;
    dates.forEach((date, i) => {
      if (Math.abs(x(date) - svgX) < Math.abs(x(dates[best]) - svgX)) best = i;
    });
    return best;
  };

  svg.addEventListener("pointermove", (event) => show(nearestIndex(event.clientX)));
  svg.addEventListener("pointerdown", (event) => show(nearestIndex(event.clientX)));
  svg.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") hide();
  });
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      show(activeIndex < 0 ? dates.length - 1 : activeIndex + (event.key === "ArrowRight" ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      show(event.key === "Home" ? 0 : dates.length - 1);
    } else if (event.key === "Escape") {
      hide();
    }
  });
}

/* ---------- Tracker ---------- */

// options: { readOnly, emptyBodyText, emptyPrText, onDeleteRecord(id) }
// Returns { update(data), render() }; data is { logs, lifts } or null.
function mountProgressTracker(root, options = {}) {
  const view = { metric: "weight", exercise: null, reps: new Set() };
  let data = null;

  root.addEventListener("change", (event) => {
    if (event.target.matches("[data-pr-exercise]")) {
      view.exercise = event.target.value;
      view.reps = new Set();
      render();
    }
  });

  root.addEventListener("click", (event) => {
    const metric = event.target.closest("[data-body-metric]")?.dataset.bodyMetric;
    if (metric) {
      view.metric = metric;
      render();
      return;
    }
    const reps = event.target.closest("[data-pr-reps]")?.dataset.prReps;
    if (reps) {
      const n = Number(reps);
      if (view.reps.has(n) && view.reps.size > 1) view.reps.delete(n);
      else view.reps.add(n);
      render();
      return;
    }
    const recordId = event.target.closest("[data-delete-pr]")?.dataset.deletePr;
    if (recordId && options.onDeleteRecord) options.onDeleteRecord(recordId);
  });

  function renderBody() {
    const logs = [...(data?.logs || [])]
      .map((log) => ({ ...log, date: formatDate(log.log_date) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const entries = logs.filter((log) => log.weight_kg !== null && log.weight_kg !== undefined && log.weight_kg !== "");
    const display = (log) => toDisplayWeight(log.weight_kg);
    const unit = getWeightUnit();
    const formatValue = (value) => `${Math.round(value * 10) / 10} ${unit}`;

    const first = entries[0];
    const latest = entries[entries.length - 1];
    const change = first && latest && entries.length > 1 ? display(latest) - display(first) : null;

    return `
      <section class="card progress-card">
        <div class="section-header">
          <div>
            <h3>Body stats</h3>
            <p class="muted small">${entries.length ? `${entries.length} entr${entries.length === 1 ? "y" : "ies"} logged` : ""}</p>
          </div>
        </div>
        ${
          entries.length
            ? `
              <div class="progress-stats">
                <div><span class="muted small">Latest</span><strong>${escapeHtml(formatValue(display(latest)))}</strong><span class="muted small">${escapeHtml(shortDate(latest.date, true))}</span></div>
                ${change === null ? "" : `<div><span class="muted small">Change since ${escapeHtml(shortDate(first.date))}</span><strong class="${change < 0 ? "trend-down" : change > 0 ? "trend-up" : ""}">${change > 0 ? "+" : ""}${escapeHtml(formatValue(change))}</strong></div>`}
                <div><span class="muted small">Lowest</span><strong>${escapeHtml(formatValue(Math.min(...entries.map(display))))}</strong></div>
                <div><span class="muted small">Highest</span><strong>${escapeHtml(formatValue(Math.max(...entries.map(display))))}</strong></div>
              </div>
              <div data-chart="body"></div>
              <details class="progress-entries">
                <summary class="small">All entries</summary>
                <table class="data-table">
                  <thead><tr><th>Date</th><th>Weight</th><th>Notes</th></tr></thead>
                  <tbody>${[...logs]
                    .reverse()
                    .map(
                      (log) => `<tr><td>${escapeHtml(shortDate(log.date, true))}</td><td>${escapeHtml(formatWeight(log.weight_kg) || "–")}</td><td>${escapeHtml(log.notes || "")}</td></tr>`,
                    )
                    .join("")}</tbody>
                </table>
              </details>`
            : `<p class="muted">${escapeHtml(options.emptyBodyText || "No body stats logged yet.")}</p>`
        }
      </section>`;
  }

  function renderPrs(groups) {
    if (!groups.size) {
      return `
        <section class="card progress-card">
          <h3>Personal records</h3>
          <p class="muted">${escapeHtml(options.emptyPrText || "No weighted lifts logged yet.")}</p>
        </section>`;
    }
    if (!groups.has(view.exercise)) {
      view.exercise = [...groups.values()].sort((a, b) => b.lifts.length - a.lifts.length)[0].key;
    }
    const group = groups.get(view.exercise);
    const available = availableRepTargets(group.lifts);
    view.reps = new Set([...view.reps].filter((n) => available.includes(n)));
    if (!view.reps.size) {
      const defaults = available.filter((n) => n === 1 || n === 5);
      for (const n of defaults.length ? defaults : available.slice(0, 2)) view.reps.add(n);
    }
    const estimate = estimatedOneRepMax(group.lifts);
    const logged = group.lifts.filter((lift) => lift.source === "logged").reverse();

    return `
      <section class="card progress-card">
        <div class="section-header">
          <div>
            <h3>Personal records</h3>
            <p class="muted small">PRs are tracked for the rep counts prescribed in your workouts.</p>
          </div>
          <label class="pr-exercise">
            <span class="muted small">Exercise</span>
            <select data-pr-exercise aria-label="Exercise">
              ${[...groups.values()]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((item) => `<option value="${escapeHtml(item.key)}" ${item.key === view.exercise ? "selected" : ""}>${escapeHtml(item.name)}</option>`)
                .join("")}
            </select>
          </label>
        </div>
        ${
          available.length
            ? `<div class="chip-group" role="group" aria-label="Prescribed rep PRs to chart">
                ${available.map((n, index) => `
                  <button type="button" class="chip-toggle" data-pr-reps="${n}" aria-pressed="${view.reps.has(n)}">
                    <i style="background:${PR_COLORS[index % PR_COLORS.length]}"></i>${n}-rep PR
                  </button>`).join("")}
              </div>`
            : `<p class="muted">No weighted sets match a numeric rep target assigned in a workout yet.</p>`
        }
        <div data-chart="prs"></div>
        <div class="progress-stats">
          ${available.map((n) => {
            const best = bestLift(group.lifts, n);
            return `<div><span class="muted small">Best ${n}-rep PR</span><strong>${best ? escapeHtml(formatWeight(best.weight_kg)) : "–"}</strong><span class="muted small">${best ? escapeHtml(`${liftLabel(best)} · ${shortDate(best.date, true)}`) : "Not lifted yet"}</span></div>`;
          }).join("")}
          ${estimate ? `<div><span class="muted small">Estimated 1RM</span><strong>${escapeHtml(formatWeight(estimate.estimate))}</strong><span class="muted small">From ${escapeHtml(liftLabel(estimate))} (Epley)</span></div>` : ""}
        </div>
        <div class="table-wrap">
          <table class="data-table pr-table">
            <thead><tr><th>Prescribed reps</th><th>Best weight</th><th>Set</th><th>Date</th></tr></thead>
            <tbody>${available.map((n) => ({ n, best: bestLift(group.lifts, n) }))
              .filter((row) => row.best)
              .map(
                (row) => `<tr><td>${row.n} reps</td><td><strong>${escapeHtml(formatWeight(row.best.weight_kg))}</strong></td><td>${escapeHtml(liftLabel(row.best))}${row.best.source === "logged" ? ' <span class="pill">logged</span>' : ""}</td><td>${escapeHtml(shortDate(row.best.date, true))}</td></tr>`,
              )
              .join("")}</tbody>
          </table>
        </div>
        ${
          logged.length
            ? `
              <details class="progress-entries">
                <summary class="small">Manually logged lifts (${logged.length})</summary>
                <ul class="logged-prs">
                  ${logged
                    .map(
                      (lift) => `
                        <li>
                          <span><strong>${escapeHtml(liftLabel(lift))}</strong> <span class="muted small">${escapeHtml(shortDate(lift.date, true))}${lift.notes ? ` · ${escapeHtml(lift.notes)}` : ""}</span></span>
                          ${options.readOnly ? "" : `<button type="button" class="btn-link" data-delete-pr="${lift.id}" aria-label="Delete ${escapeHtml(liftLabel(lift))} on ${escapeHtml(shortDate(lift.date, true))}">Delete</button>`}
                        </li>`,
                    )
                    .join("")}
                </ul>
              </details>`
            : ""
        }
      </section>`;
  }

  function render() {
    if (!data) {
      root.innerHTML = `<p class="muted">${escapeHtml(options.emptyText || "Nothing to show yet.")}</p>`;
      return;
    }
    const groups = groupLiftsByExercise(data.lifts || []);
    root.innerHTML = `<div class="progress-grid">${renderBody()}${renderPrs(groups)}</div>`;

    const bodyChart = root.querySelector('[data-chart="body"]');
    if (bodyChart) {
      const unit = getWeightUnit();
      const points = [...data.logs]
        .map((log) => ({ date: formatDate(log.log_date), raw: log.weight_kg, notes: log.notes }))
        .filter((log) => log.raw !== null && log.raw !== undefined && log.raw !== "")
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((log) => ({ date: log.date, value: toDisplayWeight(log.raw), detail: log.notes || "" }));
      renderLineChart(bodyChart, {
        series: [{ label: "Body weight", color: "#4f8cff", points }],
        formatValue: (value, short) => `${Math.round(value * 10) / 10}${short ? "" : ` ${unit}`}`,
        ariaLabel: `Body weight chart with ${points.length} entries. Use the arrow keys to read each entry.`,
      });
    }

    const prChart = root.querySelector('[data-chart="prs"]');
    if (prChart) {
      const group = groups.get(view.exercise);
      const available = availableRepTargets(group.lifts);
      const unit = getWeightUnit();
      const series = [...view.reps]
        .sort((a, b) => a - b)
        .map((n) => ({
          label: `${n}-rep PR`,
          color: PR_COLORS[available.indexOf(n) % PR_COLORS.length],
          step: true,
          points: prMilestones(group.lifts, n).map((lift) => ({
            date: lift.date,
            value: toDisplayWeight(lift.weight_kg),
            detail: `${liftLabel(lift)}${lift.source === "logged" ? " (logged)" : ""}`,
          })),
        }));
      renderLineChart(prChart, {
        series,
        formatValue: (value, short) => `${Math.round(value * 10) / 10}${short ? "" : ` ${unit}`}`,
        ariaLabel: `${group.name} personal records over time for ${series.map((item) => item.label).join(", ")}. Use the arrow keys to read each record.`,
      });
    }
  }

  return {
    update(next) {
      data = next;
      render();
    },
    render,
  };
}

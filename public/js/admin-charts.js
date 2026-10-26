// Minimal SVG charts for the admin analytics tab. Every chart is single-series
// (one hue, --series-1), drawn at the container's pixel width, and re-drawn on resize.

const SVG_NS = "http://www.w3.org/2000/svg";
const chartRegistry = new Map();

const resizeObserver = new ResizeObserver((entries) => {
  for (const entry of entries) {
    const draw = chartRegistry.get(entry.target);
    if (draw) draw();
  }
});

function registerChart(container, draw) {
  chartRegistry.set(container, draw);
  resizeObserver.observe(container);
  draw();
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

function niceStep(max, targetTicks = 4) {
  if (max <= 0) return 1;
  const raw = max / targetTicks;
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

function compactNumber(value) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function shortDate(iso) {
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString("en", { month: "short", day: "numeric" });
}

/* ---------- Tooltip ---------- */

const tooltip = () => document.getElementById("viz-tooltip");

function showTooltip(x, y, value, label) {
  const tip = tooltip();
  tip.replaceChildren();
  const strong = document.createElement("strong");
  strong.textContent = value;
  const span = document.createElement("span");
  span.textContent = label;
  tip.append(strong, span);
  tip.hidden = false;

  const { width, height } = tip.getBoundingClientRect();
  const left = Math.min(x + 14, window.innerWidth - width - 8);
  const top = y - height - 12 < 8 ? y + 16 : y - height - 12;
  tip.style.left = `${Math.max(8, left)}px`;
  tip.style.top = `${top}px`;
}

function hideTooltip() {
  tooltip().hidden = true;
}

function anchorPoint(element) {
  const rect = element.getBoundingClientRect();
  return [rect.left + rect.width / 2, rect.top];
}

function emptyState(container, message) {
  chartRegistry.delete(container);
  resizeObserver.unobserve(container);
  container.innerHTML = `<div class="chart-empty">${escapeHtml(message)}</div>`;
}

/* ---------- Vertical bar chart ---------- */

// data: [{ label, value, tooltipLabel }]; format(value) -> display string
function renderBarChart(container, data, { format = compactNumber, height = 220, emptyMessage = "No data yet" } = {}) {
  if (!data.length || data.every((item) => !item.value)) {
    emptyState(container, emptyMessage);
    return;
  }

  registerChart(container, () => {
    const width = Math.max(container.clientWidth, 280);
    const margin = { top: 12, right: 8, bottom: 26, left: 44 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const maxValue = Math.max(...data.map((item) => item.value));
    const step = niceStep(maxValue);
    const yMax = Math.ceil(maxValue / step) * step;
    const y = (value) => margin.top + innerH - (value / yMax) * innerH;

    const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, role: "img" });
    svg.setAttribute("aria-label", container.closest(".card")?.querySelector(".chart-title")?.textContent || "Bar chart");

    for (let tick = 0; tick <= yMax + 1e-9; tick += step) {
      const ty = y(tick);
      if (tick > 0) svg.append(svgEl("line", { class: "grid-line", x1: margin.left, x2: width - margin.right, y1: ty, y2: ty }));
      const label = svgEl("text", { class: "axis-label", x: margin.left - 8, y: ty + 4, "text-anchor": "end" });
      label.textContent = format(tick);
      svg.append(label);
    }

    const band = innerW / data.length;
    const barWidth = Math.max(4, Math.min(36, band * 0.62));
    const labelEvery = band < 46 ? Math.ceil(46 / band) : 1;

    data.forEach((item, index) => {
      const cx = margin.left + band * index + band / 2;
      const x0 = cx - barWidth / 2;
      const top = y(item.value);
      const base = margin.top + innerH;

      // Full-height hit target, wider than the bar itself.
      const hit = svgEl("rect", {
        class: "hit",
        x: margin.left + band * index,
        y: margin.top,
        width: band,
        height: innerH,
        fill: "transparent",
        tabindex: 0,
      });
      hit.setAttribute("aria-label", `${item.tooltipLabel || item.label}: ${format(item.value)}`);
      svg.append(hit);

      if (item.value > 0) {
        const r = Math.min(4, barWidth / 2, base - top);
        const bar = svgEl("path", {
          class: "bar",
          d: `M${x0},${base} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + barWidth - r} Q${x0 + barWidth},${top} ${x0 + barWidth},${top + r} V${base} Z`,
        });
        svg.append(bar);
        const activate = (on) => bar.classList.toggle("active", on);
        hit.addEventListener("pointermove", (event) => {
          activate(true);
          showTooltip(event.clientX, event.clientY, format(item.value), item.tooltipLabel || item.label);
        });
        hit.addEventListener("focus", () => {
          activate(true);
          const [ax, ay] = anchorPoint(bar);
          showTooltip(ax, ay, format(item.value), item.tooltipLabel || item.label);
        });
        hit.addEventListener("pointerleave", () => { activate(false); hideTooltip(); });
        hit.addEventListener("blur", () => { activate(false); hideTooltip(); });
      } else {
        hit.addEventListener("pointermove", (event) =>
          showTooltip(event.clientX, event.clientY, format(0), item.tooltipLabel || item.label));
        hit.addEventListener("pointerleave", hideTooltip);
      }

      if (index % labelEvery === 0) {
        const label = svgEl("text", { class: "axis-label", x: cx, y: height - 8, "text-anchor": "middle" });
        label.textContent = item.label;
        svg.append(label);
      }
    });

    svg.append(svgEl("line", { class: "baseline", x1: margin.left, x2: width - margin.right, y1: margin.top + innerH, y2: margin.top + innerH }));
    container.replaceChildren(svg);
  });
}

/* ---------- Horizontal bar list (ranked categories) ---------- */

// data: [{ label, sublabel, value }]
function renderHBarList(container, data, { format = String, emptyMessage = "No data yet" } = {}) {
  if (!data.length) {
    container.innerHTML = `<div class="chart-empty">${escapeHtml(emptyMessage)}</div>`;
    return;
  }
  const max = Math.max(...data.map((item) => item.value), 1);
  container.innerHTML = `<div class="hbar-list" role="list">${data
    .map(
      (item) => `
        <div class="hbar-row" role="listitem">
          <div class="hbar-label">${escapeHtml(item.label)}${item.sublabel ? `<small>${escapeHtml(item.sublabel)}</small>` : ""}</div>
          <div class="hbar-track"><div class="hbar-fill" style="width:${(item.value / max) * 100}%"></div></div>
          <div class="hbar-value">${escapeHtml(format(item.value))}</div>
        </div>`,
    )
    .join("")}</div>`;
}

/* ---------- Line chart (time series) ---------- */

// points: [{ date: 'YYYY-MM-DD', value, tooltipLabel }]
function renderLineChart(container, points, { format = String, height = 240, emptyMessage = "No data yet" } = {}) {
  if (!points.length) {
    emptyState(container, emptyMessage);
    return;
  }

  registerChart(container, () => {
    const width = Math.max(container.clientWidth, 280);
    const margin = { top: 14, right: 16, bottom: 26, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const times = points.map((point) => new Date(`${point.date}T00:00:00`).getTime());
    const tMin = Math.min(...times);
    const tMax = Math.max(...times);
    const values = points.map((point) => point.value);
    const vMin = Math.min(...values);
    const vMax = Math.max(...values);
    const step = niceStep(Math.max(vMax - vMin, vMax * 0.2, 1));
    const yMin = Math.max(0, Math.floor((vMin - step / 2) / step) * step);
    const yMax = Math.ceil((vMax + step / 4) / step) * step;

    const x = (t) => (tMax === tMin ? margin.left + innerW / 2 : margin.left + ((t - tMin) / (tMax - tMin)) * innerW);
    const y = (v) => margin.top + innerH - ((v - yMin) / (yMax - yMin)) * innerH;

    const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, role: "img" });
    svg.setAttribute("aria-label", "Strength trend line chart");

    for (let tick = yMin; tick <= yMax + 1e-9; tick += step) {
      const ty = y(tick);
      svg.append(svgEl("line", { class: tick === yMin ? "baseline" : "grid-line", x1: margin.left, x2: width - margin.right, y1: ty, y2: ty }));
      const label = svgEl("text", { class: "axis-label", x: margin.left - 8, y: ty + 4, "text-anchor": "end" });
      label.textContent = format(tick);
      svg.append(label);
    }

    // x-axis: always label the last point, then any earlier point at least 64px clear.
    const minGap = 64;
    const lastX = x(times[times.length - 1]);
    let previousX = -Infinity;
    points.forEach((point, index) => {
      const px = x(times[index]);
      const isLast = index === points.length - 1;
      if (!isLast && (px - previousX < minGap || lastX - px < minGap)) return;
      previousX = px;
      const label = svgEl("text", { class: "axis-label", x: px, y: height - 8, "text-anchor": "middle" });
      label.textContent = shortDate(point.date);
      svg.append(label);
    });

    const crosshair = svgEl("line", { class: "crosshair", y1: margin.top, y2: margin.top + innerH, visibility: "hidden" });
    svg.append(crosshair);

    if (points.length > 1) {
      const d = points.map((point, i) => `${i ? "L" : "M"}${x(times[i])},${y(point.value)}`).join(" ");
      svg.append(svgEl("path", { class: "line", d }));
    }

    const markers = points.map((point, i) => {
      const marker = svgEl("circle", { class: "marker", cx: x(times[i]), cy: y(point.value), r: 4 });
      svg.append(marker);
      return marker;
    });

    const overlay = svgEl("rect", { x: margin.left - 8, y: margin.top, width: innerW + 16, height: innerH, fill: "transparent", tabindex: 0 });
    overlay.setAttribute("aria-label", "Use left and right arrow keys to read values");
    svg.append(overlay);

    let activeIndex = -1;
    const activate = (index, clientX, clientY) => {
      markers.forEach((marker, i) => marker.setAttribute("r", i === index ? 6 : 4));
      const px = x(times[index]);
      crosshair.setAttribute("x1", px);
      crosshair.setAttribute("x2", px);
      crosshair.setAttribute("visibility", "visible");
      const point = points[index];
      if (clientX === undefined) [clientX, clientY] = anchorPoint(markers[index]);
      showTooltip(clientX, clientY, format(point.value), point.tooltipLabel || shortDate(point.date));
      activeIndex = index;
    };
    const deactivate = () => {
      markers.forEach((marker) => marker.setAttribute("r", 4));
      crosshair.setAttribute("visibility", "hidden");
      hideTooltip();
      activeIndex = -1;
    };

    overlay.addEventListener("pointermove", (event) => {
      const rect = svg.getBoundingClientRect();
      const px = ((event.clientX - rect.left) / rect.width) * width;
      let nearest = 0;
      points.forEach((_, i) => {
        if (Math.abs(x(times[i]) - px) < Math.abs(x(times[nearest]) - px)) nearest = i;
      });
      activate(nearest, event.clientX, event.clientY);
    });
    overlay.addEventListener("pointerleave", deactivate);
    overlay.addEventListener("blur", deactivate);
    overlay.addEventListener("focus", () => activate(points.length - 1));
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") activate(Math.min(points.length - 1, activeIndex + 1));
      if (event.key === "ArrowLeft") activate(Math.max(0, activeIndex - 1));
    });

    container.replaceChildren(svg);
  });
}

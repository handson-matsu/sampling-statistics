"use strict";

const lesson = document.querySelector("#lesson");
const tabs = [...document.querySelectorAll("[data-mode]")];
const byId = id => document.getElementById(id);
const number = (value, digits = 3) => {
  if (value === 0) return "0";
  if (Math.abs(value) < 10 ** -digits || Math.abs(value) >= 1e7) return value.toExponential(digits);
  return value.toLocaleString("ja-JP", { maximumFractionDigits: digits });
};
const population = (shape, mean, variance) => ({ shape, mean, variance });
const randomItem = items => items[Math.floor(Math.random() * items.length)];
const shuffle = items => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

function button(id, label, primary = false) {
  return `<button id="${id}" class="action${primary ? " primary" : ""}" type="button">${label}</button>`;
}
function select(id, label, options, selected) {
  return `<label class="field">${label}<select id="${id}">${options.map(([value, name]) =>
    `<option value="${value}" ${String(value) === String(selected) ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
}
function input(id, label, value, minimum, maximum, step = "any") {
  return `<label class="field">${label}<input id="${id}" type="number" value="${value}" min="${minimum}" max="${maximum}" step="${step}" required></label>`;
}
function stats(pairs) {
  return `<dl class="stats">${pairs.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
}
function card(title, body, extra = "") {
  return `<section class="card ${extra}"><h3>${title}</h3>${body}</section>`;
}
function chartCard(title, id, tone) {
  return card(title, `<div id="${id}"></div>`, `chart-card ${tone}`);
}
function details(body) {
  return `<details class="card"><summary>数式と計算過程</summary>${body}</details>`;
}
function layout(title, intro, controls, content) {
  lesson.innerHTML = `<div class="intro"><h2>${title}</h2><p>${intro}</p></div>
    <div class="layout"><aside class="stack" aria-label="設定と操作">${controls}</aside>
    <div class="stack">${content}</div></div>`;
}
function on(id, event, action) {
  byId(id).addEventListener(event, action);
}

const colors = {
  population: "var(--population)", mean: "var(--mean)",
  standard: "var(--standard)", reject: "var(--reject)"
};

function niceStep(target) {
  const power = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 5, 10].find(candidate => candidate * power >= target);
  return step * power;
}

function axisTicks(domain, count) {
  const step = niceStep((domain[1] - domain[0]) / (count + 0.5));
  const start = Math.ceil(domain[0] / step - 1e-9);
  const end = Math.floor(domain[1] / step + 1e-9);
  return Array.from({ length: end - start + 1 }, (_, i) => Number(((start + i) * step).toPrecision(14)));
}

function plot({ domain, yMax, xLabel, yLabel, description, draw, compact = false,
  height = compact ? 155 : 260, integerY = false, axisMarkers = [], rowTicks = false }) {
  const width = compact ? 420 : 640;
  const left = compact ? 57 : 72;
  const right = width - 23;
  const top = 12;
  const bottom = height - (axisMarkers.length ? 64 : 44);
  const x = value => left + (value - domain[0]) / (domain[1] - domain[0]) * (right - left);
  const y = value => bottom - value / (yMax || 1) * (bottom - top);
  const digits = Math.max(0, 1 - Math.floor(Math.log10((domain[1] - domain[0]) / 5)));
  let axes = axisTicks(domain, 6).map(value =>
    `<line class="grid" x1="${x(value)}" y1="${top}" x2="${x(value)}" y2="${bottom}"/>
    <text x="${x(value)}" y="${bottom + 16}" text-anchor="middle">${number(value, digits)}</text>`).join("");
  if (yMax) {
    const step = rowTicks ? niceStep(yMax / 8) : Math.max(integerY ? 1 : 0, niceStep(yMax / 4));
    const first = rowTicks ? step : 0;
    for (let index = 0; index <= Math.floor((yMax - first) / step + 1e-9); index += 1) {
      const value = first + index * step;
      axes += `<line class="grid" x1="${left}" y1="${y(value)}" x2="${right}" y2="${y(value)}"/>
        <text x="${left - 6}" y="${y(value) + 4}" text-anchor="end">${number(value, Math.max(2, -Math.floor(Math.log10(step))))}</text>`;
    }
  }
  const markedTicks = axisMarkers.map(({ value, label }) =>
    `<path d="M${x(value)} ${bottom}v5" stroke="${colors.reject}"/>
    <text class="critical-tick" x="${x(value)}" y="${bottom + 35}" text-anchor="middle">${label}</text>`).join("");
  return `<svg class="chart${compact ? " chart-compact" : ""}" role="img" aria-label="${description}" viewBox="0 0 ${width} ${height}">
    ${axes}<path class="axis" fill="none" d="M${left} ${top}V${bottom}H${right}"/>
    ${draw({ x, y, top, bottom, left, right })}${markedTicks}
    <text class="axis-label" x="${(left + right) / 2}" y="${height - 5}" text-anchor="middle">${xLabel}</text>
    ${yLabel ? `<text class="axis-label" transform="translate(14 ${(top + bottom) / 2}) rotate(-90)" text-anchor="middle">${yLabel}</text>` : ""}
    </svg>`;
}

function bar(lo, hi, count, x, y, color, base = 0, marked = false) {
  if (!count) return "";
  const left = x(lo);
  const width = x(hi) - left;
  const top = y(base + count);
  const height = y(base) - top;
  return `<rect x="${left + width * 0.035}" y="${top}" width="${width * 0.93}" height="${height}"
    fill="${color}" fill-opacity=".75" data-height="${count}"/>`
    + (marked && height >= 2
      ? `<line x1="${left}" x2="${left + width}" y1="${top}" y2="${top}" stroke="#60232c" stroke-width="2" stroke-dasharray="2 1"/>` : "");
}

function curve(domain, x, y, density, anchors = []) {
  const points = Array.from({ length: 241 }, (_, i) => domain[0] + (domain[1] - domain[0]) * i / 240);
  points.push(...anchors.filter(value => value > domain[0] && value < domain[1]));
  return points.sort((a, b) => a - b).map((value, i) => `${i ? "L" : "M"}${x(value)} ${y(density(value))}`).join(" ");
}

function verticalMarker(value, { x, top, bottom }, color, label, dash = "6 4") {
  return `<line x1="${x(value)}" x2="${x(value)}" y1="${top}" y2="${bottom}" stroke="${color}"
    stroke-width="2" stroke-dasharray="${dash}"><title>${label}</title></line>`;
}

function populationBins(pop) {
  const { mean, variance, shape } = pop;
  const sd = Math.sqrt(variance);
  if (shape === "discrete") {
    const spacing = 1 / Math.sqrt(1.25);
    return [-1.5, -0.5, 0.5, 1.5].map(value => ({
      lo: mean + (value - 0.32) * spacing * sd,
      hi: mean + (value + 0.32) * spacing * sd,
      height: 0.25
    }));
  }
  const bounds = {
    uniform: [-Math.sqrt(3), Math.sqrt(3), 18],
    triangle: [-Math.sqrt(6), Math.sqrt(6), 26],
    normal: [-4, 4, 48],
    exponential: [-1, 6, 42],
    bimodal: [-3, 3, 42]
  };
  const [start, end, count] = bounds[shape];
  const step = (end - start) / count;
  return Array.from({ length: count }, (_, i) => {
    const lo = start + i * step;
    const hi = i === count - 1 ? end : start + (i + 1) * step;
    const probability = populationCDF(shape, hi) - populationCDF(shape, lo);
    return {
      lo: mean + lo * sd,
      hi: mean + hi * sd,
      // The exact constant density also avoids floating-point changes in bar height.
      height: shape === "uniform" ? 1 / ((end - start) * sd) : probability / ((hi - lo) * sd)
    };
  });
}

function populationComparison(populations) {
  const bins = populations.map(populationBins);
  const min = Math.min(...bins.map(series => series[0].lo));
  const max = Math.max(...bins.map(series => series.at(-1).hi));
  const step = niceStep((max - min) / 7);
  const padding = (max - min) * 0.035;
  const domain = [Math.floor((min - padding) / step) * step, Math.ceil((max + padding) / step) * step];
  const peaks = { density: 0, probability: 0 };
  const units = populations.map(pop => pop.shape === "discrete" ? "probability" : "density");
  for (let i = 0; i < bins.length; i += 1) {
    peaks[units[i]] = Math.max(peaks[units[i]], ...bins[i].map(bin => bin.height));
  }
  return bins.map((series, i) => {
    const peak = peaks[units[i]];
    const step = niceStep(peak / 4);
    return { domain, bins: series, yMax: (Math.floor(peak / step + 1e-9) + 1) * step };
  });
}

function populationPlot(pop, compact = false, scale = populationComparison([pop])[0]) {
  const unit = pop.shape === "discrete" ? "確率" : "確率密度";
  return plot({
    domain: scale.domain, yMax: scale.yMax, compact,
    xLabel: "母集団の値", yLabel: unit,
    description: `${distributions[pop.shape]}。縦軸は${unit}。破線は母平均 ${number(pop.mean)}。`,
    draw: frame => scale.bins.map(bin => bar(bin.lo, bin.hi, bin.height, frame.x, frame.y, colors.population)).join("")
      + verticalMarker(pop.mean, frame, colors.population, `母平均 ${number(pop.mean)}`)
  }) + '<div class="legend"><span class="legend-dash" style="--key:var(--population)">母平均（破線）</span></div>';
}

function histogram(values, baseDomain, tone, xLabel, theory, { fixed = false, count = 40, classify, testRegion } = {}) {
  const domain = [...baseDomain];
  if (!fixed) {
    for (const value of values) {
      domain[0] = Math.min(domain[0], value);
      domain[1] = Math.max(domain[1], value);
    }
  }
  const width = (domain[1] - domain[0]) / count;
  const bins = Array.from({ length: count }, () => [0, 0]);
  let below = 0;
  let above = 0;
  for (const value of values) {
    if (value < domain[0]) { below += 1; continue; }
    if (value > domain[1]) { above += 1; continue; }
    const bin = Math.min(count - 1, Math.max(0, Math.floor((value - domain[0]) / width)));
    bins[bin][classify?.(value) ? 1 : 0] += 1;
  }
  const models = Array.isArray(theory) ? theory : theory ? [theory] : [];
  const density = model => value => values.length * (normalCDF((value + width / 2 - model.mean) / model.sd)
    - normalCDF((value - width / 2 - model.mean) / model.sd));
  const yMax = Math.max(4, Math.ceil(Math.max(
    ...models.map(model => density(model)(model.mean)),
    ...bins.map(([ordinary, flagged]) => ordinary + flagged)
  ) / 4) * 4);
  const keys = classify
    ? '<span>棄却しない</span><span class="legend-dash" style="--key:var(--reject)">棄却する（棒の上端に破線）</span>'
    : "<span>観測度数</span>";
  const curveKeys = models.map(model => `<span class="${model.dash ? "legend-dash" : ""}" style="--key:${model.color || "#192e42"}">${model.label}</span>`).join("");
  return plot({
    domain, yMax, integerY: true, xLabel, yLabel: "度数（回）",
    description: `${xLabel}の度数分布。抽出回数は${values.length}回。`,
    draw: frame => {
      const { x, y, top, bottom, left, right } = frame;
      const shading = testRegion ? `<rect x="${left}" y="${top}" width="${x(testRegion.lower) - left}" height="${bottom - top}" fill="${colors.reject}" opacity=".11"/>
        <rect x="${x(testRegion.upper)}" y="${top}" width="${right - x(testRegion.upper)}" height="${bottom - top}" fill="${colors.reject}" opacity=".11"/>` : "";
      const bars = bins.map(([ordinary, flagged], i) => {
        const lo = domain[0] + i * width;
        const hi = domain[0] + (i + 1) * width;
        return bar(lo, hi, ordinary, x, y, colors[tone])
          + bar(lo, hi, flagged, x, y, colors.reject, ordinary, true);
      }).join("");
      const markers = testRegion ? verticalMarker(testRegion.lower, frame, colors.reject, "左の棄却境界", "3 3")
        + verticalMarker(testRegion.upper, frame, colors.reject, "右の棄却境界", "3 3")
        + verticalMarker(testRegion.nullMean, frame, "#24384c", "仮説の母平均", "none")
        + verticalMarker(testRegion.trueMean, frame, colors.population, "真の母平均", "7 4") : "";
      const curves = values.length ? models.map(model =>
        `<path class="reference-curve" d="${curve(domain, x, y, density(model), [model.mean])}" fill="none"
          stroke="${model.color || "#192e42"}" stroke-width="${model.dash ? 2.2 : 3}" stroke-dasharray="${model.dash || "none"}"/>`).join("") : "";
      return shading + bars + markers + curves;
    }
  }) + (values.length && models.length || classify ? `<div class="legend">${keys}${values.length ? curveKeys : ""}</div>` : "")
    + (values.length && models.length ? '<p class="note">曲線の高さは階級幅あたりの期待度数です。</p>' : "")
    + (testRegion ? '<div class="legend"><span class="legend-dash" style="--key:var(--reject)">棄却域（淡い赤）と境界（赤い破線）</span><span style="--key:#24384c">仮説の母平均（実線）</span><span class="legend-dash" style="--key:var(--population)">真の母平均（破線）</span></div>' : "")
    + (below || above ? `<p class="feedback">表示範囲外　左に ${number(below)}回 ／ 右に ${number(above)}回</p>` : "");
}

function sampleDisplay(draw, zLabel = "", zValue = draw?.z, showValues = true, format = number) {
  if (!draw) return '<p class="muted">抽出すると、ここに結果が表示されます。</p>';
  return `${showValues ? `<p class="numbers" tabindex="0">${draw.values.map(value => number(value)).join("、")}</p>` : ""}
    <div class="result"><span class="mean">標本平均 <strong>${format(draw.mean)}</strong></span>
    ${zLabel ? `<span class="standard">${zLabel} <strong>${format(zValue)}</strong></span>` : ""}</div>`;
}

const standardFormula = "<p>独立に同じ母集団から抽出します。標本平均の期待値は μ、分散は σ² / n、標準誤差は √(σ² / n) です。</p>";

const inferenceSizes = [1, 2, 4, 5, 9, 16, 25, 30, 64, 100];
const inferenceVariances = [1, 4, 9, 16, 25];
const alphaOptions = [1, 5, 10].map(value => [value, `${value}%`]);

function populationSettings(prefix, { shape, variance, n }) {
  return select(`${prefix}-shape`, "母集団の分布", Object.entries(distributions), shape)
    + select(`${prefix}-variance`, "母分散 σ²", inferenceVariances.map(value => [value, value]), variance)
    + select(`${prefix}-size`, "標本サイズ n", inferenceSizes.map(value => [value, `${value}個`]), n);
}

function populationSettingsValues(prefix) {
  return {
    shape: byId(`${prefix}-shape`).value,
    variance: Number(byId(`${prefix}-variance`).value),
    n: Number(byId(`${prefix}-size`).value)
  };
}

function inferenceNote(shape) {
  return shape === "normal"
    ? "正規母集団では、どの標本サイズでも標本平均は厳密に正規分布に従います。"
    : "非正規母集団では中心極限定理に基づく正規近似を使います。標本サイズが小さいと、実際の標本平均の分布は正規曲線からずれることがあります。";
}

function standardErrorLine(variance, n) {
  const se = Math.sqrt(variance / n);
  const shown = number(se, 6);
  return `標準誤差　√(${variance} / ${n}) ${Number(shown) === se ? "=" : "≈"} ${shown}`;
}

function cltMode() {
  const draws = [];
  const sizes = [1, 10, 100, 1000];
  const presets = [1, 5, 30, 100];
  let latest;
  layout("中心極限定理", "標本サイズを変え、標本平均の広がりと分布の形を観察しましょう。",
    card("母集団と標本", select("shape", "母集団の分布", Object.entries(distributions), "exponential")
      + input("mean", "期待値 μ", 0, -1000000, 1000000)
      + input("variance", "分散 σ²", 1, 0.000001, 1000000)
      + input("size", "標本サイズ n（1回に抽出する値の個数）", 5, 1, 500, 1)
      + `<div class="actions" role="group" aria-label="標本サイズの候補">${presets.map(size => button(`preset-size-${size}`, `${size}個`)).join("")}</div>`
      + '<p id="settings-error" class="note" role="status"></p>')
    + card("標本抽出", '<p class="note">1回の抽出につき標本平均が1つ増えます。</p>'
      + `<div class="actions">${sizes.map(size => button(`draw-${size}`, `${number(size)}回`, size === 1)).join("")}</div>
      <p class="key-result" id="draw-count" aria-live="polite"></p>`
      + button("reset", "抽出結果をリセット")
      + '<label class="check"><input id="theory" type="checkbox" checked>正規分布の理論曲線</label>'),
    chartCard("母集団の分布", "population-chart", "population")
    + card("最後に抽出した標本", '<div id="last-sample"></div>')
    + chartCard("標本平均の度数分布", "means-chart", "mean")
    + chartCard("標準化した標本平均の度数分布", "z-chart", "standard")
    + details(standardFormula + '<div id="clt-formula"></div>'));

  const fields = ["shape", "mean", "variance", "size"];
  const config = () => ({
    pop: population(byId("shape").value, byId("mean").valueAsNumber, byId("variance").valueAsNumber),
    n: byId("size").valueAsNumber
  });
  function render() {
    const valid = fields.every(id => byId(id).validity.valid);
    sizes.forEach(size => { byId(`draw-${size}`).disabled = !valid; });
    byId("reset").disabled = draws.length === 0;
    byId("draw-count").textContent = `抽出回数 ${number(draws.length)}回`;
    byId("last-sample").innerHTML = sampleDisplay(latest, "標準化した値 z");
    byId("settings-error").textContent = valid ? "" : "整数の標本サイズは1〜500、期待値は−1,000,000〜1,000,000、分散は0.000001〜1,000,000で入力してください。";
    if (!valid) {
      ["population-chart", "means-chart", "z-chart", "clt-formula"].forEach(id => { byId(id).textContent = ""; });
      return;
    }
    const { pop, n } = config();
    const sd = Math.sqrt(pop.variance);
    const se = sd / Math.sqrt(n);
    const show = byId("theory").checked;
    const label = pop.shape === "normal" ? "理論上の正規分布" : "正規近似";
    byId("population-chart").innerHTML = populationPlot(pop);
    byId("means-chart").innerHTML = histogram(draws.map(draw => draw.mean), [pop.mean - 4 * sd, pop.mean + 4 * sd],
      "mean", "標本平均", show ? { mean: pop.mean, sd: se, label } : null, { fixed: true, count: 80 })
      + '<p class="note">横軸は母平均 ± 母標準偏差の4倍に固定しています。標本サイズを変えても同じ尺度で比較できます。</p>';
    byId("z-chart").innerHTML = histogram(draws.map(draw => draw.z), [-4, 4],
      "standard", "標準化した標本平均 z", show ? { mean: 0, sd: 1, label: `標準正規分布・${label}` } : null, { fixed: true })
      + (pop.shape === "normal" ? "" : '<p class="note">非正規母集団では曲線は正規近似です。近似の精度は標本サイズや母集団の形によって変わります。</p>');
    byId("clt-formula").innerHTML = `<p>期待値 ${number(pop.mean)}、標本平均の分散 ${number(pop.variance / n)}、標準誤差 ${number(se)}。</p>
      <p>z = (標本平均 − μ) / √(σ² / n)${latest ? ` = ${number(latest.z)}` : ""}</p>`;
  }
  function reset() {
    draws.length = 0;
    latest = undefined;
    render();
  }
  fields.forEach(id => on(id, "input", reset));
  presets.forEach(size => on(`preset-size-${size}`, "click", () => {
    if (byId("size").valueAsNumber === size) return;
    byId("size").value = size;
    reset();
  }));
  on("reset", "click", reset);
  on("theory", "change", render);
  sizes.forEach(size => on(`draw-${size}`, "click", () => {
    const { pop, n } = config();
    for (let i = 0; i < size; i += 1) {
      latest = sample(pop, n);
      draws.push({ mean: latest.mean, z: latest.z });
    }
    render();
  }));
  render();
}

function quizMode(level = "basic") {
  const advanced = level === "advanced";
  let n = advanced ? 1 : 8;
  const shapes = shuffle(["uniform", "triangle", ...shuffle(["normal", "exponential", "bimodal", "discrete"]).slice(0, 2)]);
  const center = randomItem([-2, 0, 2]);
  const spread = randomItem([1, 2, 4]);
  const choices = shuffle(advanced
    ? shapes.map(shape => population(shape, center, spread))
    : [[center - 2, 1], [center - 2, 9], [center + 2, 1], [center + 2, 9]]
      .map(([mean, variance], i) => population(shapes[i], mean, variance)));
  const answer = randomItem(choices);
  const scales = populationComparison(choices);
  const graphs = choices.map((pop, i) => populationPlot(pop, true, scales[i]));
  const means = [];
  const amounts = [1, 10, 100];
  let latest;
  let submitted = false;
  const choiceLabel = i => `${"ABCD"[i]}　${distributions[choices[i].shape]}`;
  const choiceValues = pop => `期待値 ${number(pop.mean)} ／ 分散 ${number(pop.variance)}`;
  layout("母集団クイズ", "標本平均の中心と広がりから、抽出元の母集団を選びましょう。",
    card("問題設定", select("quiz-level", "難易度", [["basic", "通常問題"], ["advanced", "発展問題"]], level)
      + (advanced ? select("quiz-size", "標本サイズ n", [[1, "1個"], [5, "5個"], [30, "30個"]], n)
        : stats([["標本サイズ n", n]]))
      + `<div class="actions">${button("new-quiz", "次の問題")}</div>`)
    + card("標本抽出", `<div class="actions">${amounts.map(amount => button(`quiz-draw-${amount}`, `${amount}回抽出`, amount === 1)).join("")}</div>
      <p class="key-result" id="quiz-count" aria-live="polite"></p>
      <label class="check"><input type="checkbox" id="quiz-values">個々の標本値を表示</label>`),
    chartCard("標本平均の度数分布", "quiz-chart", "mean")
    + card("最後に抽出した標本", '<div id="quiz-sample"></div>')
    + card("母集団を選ぶ", (advanced
      ? '<p class="note">候補の期待値と分散は共通です。同じ問題で標本サイズを大きくして、形の手がかりがどう変わるかを比べましょう。標本サイズを変えると抽出結果はリセットされます。有限回の抽出から元の形を確実に識別できるとは限りません。</p>'
      : '<p class="note">候補の母平均は破線です。標本平均が集まる位置と広がりを比べましょう。</p>')
      + `<div class="options">${choices.map((pop, i) => `<button class="option population" id="option-${i}" type="button" disabled aria-pressed="false">
        <strong>${choiceLabel(i)}</strong><div>${choiceValues(pop)}</div>
        ${graphs[i]}</button>`).join("")}</div><div id="quiz-feedback" aria-live="polite"></div>`)
    + details(standardFormula + '<p>正規母集団の標本平均は正規分布に従います。非正規母集団で標本平均を正規分布として扱う場合は近似です。</p>'));
  const options = choices.map((_, i) => byId(`option-${i}`));
  function renderSample() {
    byId("quiz-sample").innerHTML = sampleDisplay(latest, "", undefined, byId("quiz-values").checked);
  }
  function render() {
    const maxSE = Math.sqrt(Math.max(...choices.map(pop => pop.variance)) / n);
    const domain = [Math.min(...choices.map(pop => pop.mean)) - 4 * maxSE,
      Math.max(...choices.map(pop => pop.mean)) + 4 * maxSE];
    byId("quiz-count").textContent = `抽出回数 ${number(means.length)}回`;
    byId("quiz-chart").innerHTML = histogram(means, domain, "mean", "標本平均");
    options.forEach(option => { option.disabled = !means.length || submitted; });
    renderSample();
  }
  on("new-quiz", "click", () => {
    quizMode(level);
    byId("new-quiz").focus();
  });
  on("quiz-level", "change", event => {
    quizMode(event.target.value);
    byId("quiz-level").focus();
  });
  if (advanced) on("quiz-size", "change", event => {
    n = Number(event.target.value);
    means.length = 0;
    latest = undefined;
    render();
  });
  on("quiz-values", "change", renderSample);
  amounts.forEach(amount => on(`quiz-draw-${amount}`, "click", () => {
    for (let i = 0; i < amount; i += 1) {
      latest = sample(answer, n);
      means.push(latest.mean);
    }
    render();
  }));
  options.forEach((option, i) => option.addEventListener("click", () => {
    submitted = true;
    option.setAttribute("aria-pressed", "true");
    options.forEach(item => { item.disabled = true; });
    amounts.forEach(amount => { byId(`quiz-draw-${amount}`).disabled = true; });
    if (advanced) byId("quiz-size").disabled = true;
    const correct = choices.indexOf(answer);
    byId(`option-${correct}`).classList.add("correct-option");
    byId("quiz-feedback").innerHTML = `<div class="feedback"><strong class="key-result">${i === correct ? "正解です。" : "正解を確認しましょう。"}</strong>
      <p>あなたの選択　${choiceLabel(i)}<br>実際の母集団　${choiceLabel(correct)}</p>
      <p>標本平均の期待値は母平均と同じ ${number(answer.mean)} です。標本平均の分散は母分散を標本サイズ ${n} で割った約 ${number(answer.variance / n)} です。</p></div>
      <div class="options population-comparison"><div class="answer-graph"><strong>${choiceLabel(correct)}</strong><div>${choiceValues(answer)}</div>${graphs[correct]}</div></div>`;
    byId("new-quiz").focus({ preventScroll: true });
  }));
  render();
}

function intervalDomain(entries, se, reference) {
  let lo = reference;
  let hi = reference;
  for (const [lower, upper] of entries) {
    lo = Math.min(lo, lower);
    hi = Math.max(hi, upper);
  }
  return [lo - 0.55 * se, hi + 0.55 * se];
}

function intervalsPlot(entries, domain, { sampleMean, nullMean, trueMean, compact = false, numbered = false } = {}) {
  const height = numbered ? Math.max(180, 66 + entries.length * 12) : compact ? 105 : 150;
  const legend = [
    sampleMean === undefined ? "" : '<span class="legend-dash" style="--key:var(--mean)">標本平均（短い破線）</span>',
    nullMean === undefined ? "" : `<span style="--key:#24384c">仮説の母平均 ${number(nullMean)}（実線）</span>`,
    trueMean === undefined ? "" : '<span class="legend-dash" style="--key:var(--population)">真の母平均（長い破線）</span>',
    trueMean === undefined ? "" : "<span>母平均を含む（端点 ●）</span>",
    trueMean === undefined ? "" : '<span style="--key:var(--reject)">母平均を含まない（端点 ×）</span>'
  ].join("");
  return (!compact && legend ? `<div class="legend">${legend}</div>` : "") + plot({
    domain, yMax: numbered ? entries.length + 0.5 : null, rowTicks: numbered, compact, height,
    xLabel: "母平均 μ の候補値", yLabel: numbered ? "実験番号" : "",
    description: `${entries.length}本の区間。${sampleMean === undefined ? "" : `標本平均 ${number(sampleMean)}。`}${nullMean === undefined ? "" : `仮説の母平均 ${number(nullMean)}。`}${trueMean === undefined ? "" : `真の母平均 ${number(trueMean)}。`}`,
    draw: frame => {
      const { x, y, top, bottom } = frame;
      const marks = (nullMean === undefined ? "" : verticalMarker(nullMean, frame, "#24384c", "仮説の母平均", "none"))
        + (sampleMean === undefined ? "" : verticalMarker(sampleMean, frame, colors.mean, "標本平均", "2 3"))
        + (trueMean === undefined ? "" : verticalMarker(trueMean, frame, colors.population, "真の母平均", "8 4"));
      return entries.map((bounds, i) => {
        const row = numbered ? y(i + 1) : (top + bottom) / 2;
        const misses = trueMean !== undefined && !includesMean(bounds, trueMean);
        const color = misses ? colors.reject : colors.mean;
        const caps = bounds.map(value => misses
          ? `<path d="M${x(value) - 3} ${row - 3}l6 6m0 -6l-6 6" stroke="${color}" stroke-width="1.5"/>`
          : `<circle cx="${x(value)}" cy="${row}" r="${numbered ? 2.4 : 4}" fill="${color}"/>`).join("");
        return `<g data-coverage="${trueMean === undefined ? "hidden" : misses ? "miss" : "cover"}"><title>区間 ${i + 1}　${displayedBounds(bounds, trueMean)}</title>
          <line x1="${x(bounds[0])}" x2="${x(bounds[1])}" y1="${row}" y2="${row}" stroke="${color}" stroke-width="${numbered ? 1.7 : 3}"/>${caps}</g>`;
      }).join("") + marks;
    }
  });
}

function displayedBounds(bounds, mean) {
  const nearBoundary = mean !== undefined && bounds.some(value => Math.abs(value - mean) < 0.0001);
  return bounds.map(value => nearBoundary ? String(value) : number(value, 4)).join(" ～ ");
}

function intervalMode(initial = { shape: "normal", variance: 16, n: 16, level: 95 }) {
  const trueMean = randomItem([8, 9, 10, 11, 12]) + randomItem([0, 0.25, 0.5]);
  let { shape, variance, n, level } = initial;
  let pop = population(shape, trueMean, variance);
  let se = Math.sqrt(variance / n);
  const amounts = [1, 25, 100];
  const repeated = [];
  let latest;
  let bounds;
  let choices;
  let choiceDomain;
  let selected = -1;
  layout("区間推定", "標本平均を中心とする区間を選び、同じ方法で作った区間が母平均をどれくらい含むか観察しましょう。",
    card("問題設定", populationSettings("interval", initial) + stats([["母平均 μ", "種明かしで公開"]])
      + select("confidence", "信頼係数", [90, 95, 99].map(value => [value, `${value}%`]), level)
      + `<div class="actions">${button("interval-draw", "標本を抽出", true)}${button("new-interval", "次の問題")}</div>`
      + '<p class="note">1問につき1回抽出できます。</p>'),
    card("抽出した標本", '<div id="interval-sample"></div>')
    + card("信頼区間を選ぶ", `<div id="interval-method" class="method-note" aria-live="polite"></div>
      <div id="interval-choices"><p class="muted">標本を抽出すると選択肢が表示されます。</p></div>
      <div id="interval-answer" aria-live="polite"></div>
      <div class="actions">${button("reveal-interval", "種明かし", true)}</div>
      <div id="interval-feedback" aria-live="polite"></div>`, "chart-card mean")
    + details(standardFormula + '<div id="interval-formula"></div>')
    + `<section class="card chart-card mean" id="interval-repeat-panel" hidden><h3>信頼区間を繰り返し作る</h3>
      <p class="note">同じ母集団・標本サイズ・信頼係数で、毎回新しい標本を使います。</p>
      <div class="actions">${amounts.map(amount => button(`repeat-interval-${amount}`, `${amount}回追加`, amount === 1)).join("")}</div>
      <div id="interval-totals" class="key-result" aria-live="polite"></div>
      <div id="interval-repeat" class="scroll-chart" tabindex="0" aria-label="繰り返し作った信頼区間" hidden></div>
      <p class="note" id="interval-repeat-note"></p></section>`);
  const revealButton = byId("reveal-interval");
  revealButton.disabled = true;

  function renderFormula() {
    const critical = criticalConfidence[level];
    const halfWidth = number(critical * se);
    byId("interval-method").innerHTML = `<p class="note">${inferenceNote(shape)}</p>
      <p><strong>信頼区間の半幅 = 臨界値 × √(母分散 / 標本サイズ)</strong></p>
      <ul class="calculation-steps">
        <li>${standardErrorLine(variance, n)}</li>
        <li>${level}%の臨界値 ≈ ${critical.toFixed(3)}</li>
        <li>信頼区間の半幅 ≈ ${critical.toFixed(3)} × ${number(se, 6)} ≈ ${halfWidth}</li>
        <li>信頼区間　標本平均 ± 約 ${halfWidth}</li>
      </ul>`;
    byId("interval-formula").innerHTML = `<p>標本平均を母平均と標準誤差で標準化し、標準正規分布の中央 ${level}% に対応する臨界値を使います。${level === 95 ? "同じ臨界値（約1.96）が、有意水準5%の両側検定にも登場します。" : ""}</p>`;
  }

  function answer(i) {
    selected = i;
    const index = choices.indexOf(bounds);
    for (let j = 0; j < choices.length; j += 1) {
      const option = byId(`interval-option-${j}`);
      option.disabled = true;
      option.setAttribute("aria-pressed", String(j === selected));
      if (j === index) option.classList.add("correct-option");
    }
    byId("interval-answer").innerHTML = `<div class="feedback"><strong class="key-result">${selected === index ? "正解です。" : "正しい区間を確認しましょう。"}</strong>
      <p>あなたの選択は ${"ABCD"[selected]}、正しい ${level}% 信頼区間は ${"ABCD"[index]} の <strong>${displayedBounds(bounds)}</strong> です。</p>
      <p>${selected === index ? "標本平均から左右に、信頼係数に応じた半幅を取っています。" : choices[selected].hint}</p></div>`;
    revealButton.disabled = false;
    revealButton.focus();
  }

  function displayChoices() {
    byId("interval-choices").innerHTML = `<p class="note">破線は標本平均 ${number(latest.mean, 4)} です。計算した半幅に対応する区間を選びましょう。</p>
      <div class="options">${choices.map((entry, i) => `<button type="button" class="option mean" id="interval-option-${i}" aria-pressed="false">
      <strong>${"ABCD"[i]}　${displayedBounds(entry)}</strong>
      ${intervalsPlot([entry], choiceDomain, { sampleMean: latest.mean, compact: true })}</button>`).join("")}</div>`;
    choices.forEach((_, i) => on(`interval-option-${i}`, "click", () => answer(i)));
  }

  for (const setting of ["shape", "variance", "size"]) on(`interval-${setting}`, "change", () => {
    ({ shape, variance, n } = populationSettingsValues("interval"));
    pop = population(shape, trueMean, variance);
    se = Math.sqrt(variance / n);
    renderFormula();
  });
  on("confidence", "change", event => {
    level = Number(event.target.value);
    renderFormula();
  });
  on("new-interval", "click", () => {
    intervalMode({ shape, variance, n, level });
    byId("new-interval").focus();
  });
  on("interval-draw", "click", () => {
    latest = sample(pop, n);
    byId("interval-sample").innerHTML = sampleDisplay(latest);
    bounds = confidenceInterval(latest.mean, se, level);
    const wrong = (margin, hint) => Object.assign([latest.mean - margin, latest.mean + margin], { hint });
    const critical = criticalConfidence[level];
    const sd = Math.sqrt(variance);
    const half = critical * se;
    const distractors = n === 1 ? [
      wrong(half * 2, "全幅は半幅の2倍です。標本平均から片側に取る長さには半幅を使います。"),
      wrong(half / 2, "臨界値と標準誤差の積は片側の長さなので、さらに半分にする必要はありません。")
    ] : [
      wrong(critical * sd / n, "この区間は母標準偏差を標本サイズで割っています。標準誤差は母標準偏差を標本サイズの平方根で割った値です。"),
      wrong(critical * sd, "この区間は母標準偏差を使っています。標本平均の広がりには標準誤差を使います。")
    ];
    choices = shuffle([bounds, wrong(se, "この区間の半幅は標準誤差です。信頼係数に応じた臨界値を掛けると、必要な半幅が得られます。"), ...distractors]);
    choiceDomain = intervalDomain(choices, se, latest.mean);
    for (const id of ["confidence", "interval-draw", "interval-shape", "interval-variance", "interval-size"]) byId(id).disabled = true;
    displayChoices();
    renderFormula();
    byId("interval-option-0").focus();
  });
  on("reveal-interval", "click", () => {
    const includes = includesMean(bounds, pop.mean);
    const domain = [Math.min(choiceDomain[0], pop.mean - 0.15 * se), Math.max(choiceDomain[1], pop.mean + 0.15 * se)];
    byId("interval-feedback").innerHTML = `<div class="feedback"><strong class="key-result">真の母平均 μ = ${number(pop.mean)}</strong>
      <p>正しい信頼区間 ${displayedBounds(bounds, pop.mean)} は、真の母平均を${includes ? "含んでいます" : "含んでいません"}。</p>
      ${intervalsPlot([bounds], domain, { sampleMean: latest.mean, trueMean: pop.mean })}</div>`
      + `<h3 class="reveal-heading">実際の母集団</h3>${populationPlot(pop)}`;
    revealButton.disabled = true;
    byId("interval-repeat-note").textContent = shape === "normal"
      ? `同じ方法で区間を繰り返し作ると、長期的に約 ${level}% の区間が真の母平均を含みます。`
      : `正規近似で ${level}% を目標にした区間です。実際の被覆率は母集団の形や標本サイズによって変わります。`;
    byId("interval-totals").textContent = "実験回数 0回";
    byId("interval-repeat-panel").hidden = false;
  });
  amounts.forEach(amount => on(`repeat-interval-${amount}`, "click", () => {
    for (let i = 0; i < amount; i += 1) {
      repeated.push(confidenceInterval(sample(pop, n).mean, se, level));
    }
    const covered = repeated.filter(entry => includesMean(entry, pop.mean)).length;
    byId("interval-totals").innerHTML = stats([
      ["実験回数", `${number(repeated.length)}回`],
      ["母平均を含んだ回数", `${number(covered)}回`],
      ["母平均を含まなかった回数", `${number(repeated.length - covered)}回`],
      ["母平均を含んだ割合", `${number(100 * covered / repeated.length, 1)}%`]
    ]);
    const chart = byId("interval-repeat");
    chart.hidden = false;
    chart.innerHTML = intervalsPlot(repeated, intervalDomain(repeated, se, pop.mean), { trueMean: pop.mean, numbered: true });
    chart.scrollTop = 0;
  }));
  renderFormula();
}

function testPlot({ observed, nullMean, se, critical, alpha, standardized, approximate }) {
  const z = observed === undefined ? 0 : (observed - nullMean) / se;
  const extent = Math.max(4.25, Math.abs(z) + 0.45);
  const toAxis = value => standardized ? value : nullMean + se * value;
  const spread = standardized ? 1 : se;
  const center = toAxis(0);
  const domain = [-extent, extent].map(toAxis);
  const lower = toAxis(-critical);
  const upper = toAxis(critical);
  const density = value => normalDensity((value - center) / spread) / spread;
  const tone = standardized ? colors.standard : colors.mean;
  const focused = toAxis(z);
  const nearBoundary = observed !== undefined && Math.abs(Math.abs(z) - critical) < 0.002;
  const label = value => nearBoundary ? String(value) : number(value, 4);
  const humanLabel = standardized ? "標準化した標本平均 z" : "標本平均";
  return plot({
    domain, yMax: 0.4 / spread, xLabel: humanLabel, yLabel: "確率密度", height: 300,
    axisMarkers: [lower, upper].map(value => ({ value, label: label(value) })),
    description: `帰無仮説のもとでの${humanLabel}${approximate ? "の正規近似" : "の分布"}。棄却域の境界は ${label(lower)} と ${label(upper)}。左右の棄却域は正規曲線でそれぞれ ${number(alpha / 2)}%。${observed === undefined ? "" : `観測値は ${label(focused)}。`}`,
    draw: frame => {
      const { x, y, bottom } = frame;
      const areas = [
        [domain[0], lower, colors.reject, 0.24],
        [lower, upper, tone, 0.12],
        [upper, domain[1], colors.reject, 0.24]
      ];
      return areas.map(([lo, hi, fill, opacity]) =>
        `<path fill="${fill}" fill-opacity="${opacity}" d="${curve([lo, hi], x, y, density)} L${x(hi)} ${bottom} H${x(lo)} Z"/>`).join("")
        + [lower, upper].map(value => `<line x1="${x(value)}" x2="${x(value)}" y1="${y(density(value))}" y2="${bottom}"
          stroke="${colors.reject}" stroke-width="2" stroke-dasharray="3 2"/>`).join("")
        + `<path d="${curve(domain, x, y, density, [center])}" fill="none" stroke="${tone}" stroke-width="2"/>`
        + (observed === undefined ? "" : verticalMarker(focused, frame, "#182c3d", `観測値 ${label(focused)}`, "8 3")
          + `<circle data-observed cx="${x(focused)}" cy="${y(density(focused))}" r="5" fill="#182c3d"/>`);
    }
  }) + `<div class="legend"><span style="--key:${tone}">${approximate ? "正規近似で中央" : "中央"} ${100 - alpha}%</span>
    <span class="legend-dash" style="--key:var(--reject)">${approximate ? "正規近似で" : ""}左の棄却域 ${number(alpha / 2)}% ／ 右の棄却域 ${number(alpha / 2)}%</span>
    ${observed === undefined ? "" : `<span class="legend-dash" style="--key:#182c3d">観測値 ${label(focused)}（黒い破線）</span>`}</div>`;
}

function testOutcome(nullTrue, rejected) {
  if (nullTrue) return rejected ? "typeOne" : "keptTrue";
  return rejected ? "rejectedFalse" : "typeTwo";
}

const testOutcomeText = {
  keptTrue: "真の帰無仮説を棄却しませんでした。",
  typeOne: "真の帰無仮説を棄却しました。第1種の過誤です。",
  rejectedFalse: "偽の帰無仮説を棄却しました。",
  typeTwo: "偽の帰無仮説を棄却しませんでした。第2種の過誤です。"
};
const testHistory = { total: 0, correct: 0, keptTrue: 0, typeOne: 0, rejectedFalse: 0, typeTwo: 0 };
const testCases = [];

function testMode(initial = { shape: "normal", variance: 16, n: 25, alpha: 5, nullMean: 10 }) {
  const { nullMean } = initial;
  let { shape, variance, n, alpha } = initial;
  if (!testCases.length) testCases.push(...shuffle([true, true, false, false]));
  const nullTrue = testCases.pop();
  const quizDifference = randomItem([-2, -1, 1, 2]);
  const trueMean = nullTrue ? nullMean : nullMean + quizDifference;
  let pop;
  let se;
  const amounts = [1, 10, 100, 1000];
  const experiment = [];
  let latest;
  let picked;
  let revealed = false;
  let standardized = false;
  let lastNonzeroDifference = quizDifference;
  const initialPop = () => ({ shape, variance, n });

  layout("仮説検定", "区間推定は未知の母平均がどの程度の値かを推定します。仮説検定では、基準値について立てた仮説を、得られた標本に基づいて棄却できるかを判断します。",
    card("問題設定", stats([["帰無仮説 H₀", `μ = ${number(nullMean)}`], ["対立仮説 H₁", `μ ≠ ${number(nullMean)}`]])
      + populationSettings("test", initial)
      + select("test-alpha", "有意水準 α", alphaOptions, alpha)
      + `<div class="actions">${button("test-draw", "標本を抽出", true)}${button("new-test", "次の問題")}</div>`
      + '<p class="note">両側検定です。1問につき1回抽出できます。</p>')
    + card("クイズの記録", '<div id="test-history"></div>'),
    card("帰無仮説のもとでの標本平均の分布",
      `<div class="actions graph-switch" role="group" aria-label="グラフの表示">
        ${button("test-raw", "標本平均")}${button("test-standard", "標準化した標本平均")}
      </div><div id="test-chart"></div><p class="note">標準化すると横軸の単位が変わります。観測値と棄却域の位置関係は同じです。</p>
      <div id="test-method" class="method-note" aria-live="polite"></div>`, "chart-card mean")
    + card("抽出した標本", '<div id="test-sample"></div>')
    + card("検定の判断", `<div class="actions">${button("reject", "帰無仮説を棄却する")}
      ${button("keep", "帰無仮説を棄却しない")}</div><div id="test-feedback" aria-live="polite"></div>
      <div id="test-interval" aria-live="polite"></div>
      <div class="actions" id="test-reveal-action" hidden>${button("reveal-test", "種明かし", true)}</div>
      <div id="test-reveal" aria-live="polite"></div>`)
    + details(standardFormula + '<div id="test-formula"></div>')
    + `<section class="card chart-card mean" id="test-repeat-panel" hidden>
      <h3>同じ母集団で検定を繰り返す</h3>
      <p class="note">ここでは真の母平均と実験条件を変えて比較できます。条件を変えると、この実験の度数がリセットされます。</p>
      <div id="experiment-controls"></div><div id="experiment-settings"></div>
      <div class="actions">${amounts.map(amount => button(`test-repeat-${amount}`, `${number(amount)}回追加`, amount === 1)).join("")}</div>
      <div id="experiment-counts" class="key-result" aria-live="polite"></div><div id="experiment-chart"></div>
      <div id="experiment-note" class="method-note" aria-live="polite"></div></section>`);

  const zScore = mean => (mean - nullMean) / se;
  const limits = (standardError, significance) => confidenceInterval(nullMean, standardError, 100 - significance);
  const rejects = (mean, boundaries) => !includesMean(boundaries, mean);

  function renderHistory() {
    const { total, correct, keptTrue, typeOne, rejectedFalse, typeTwo } = testHistory;
    byId("test-history").innerHTML = stats([
      ["検定ルールの正答率", total ? `${number(100 * correct / total, 1)}%（${correct} / ${total}問）` : "未解答"],
      ["検定の第1種の過誤", `${typeOne} / ${keptTrue + typeOne}件（H₀ が真）`],
      ["検定の第2種の過誤", `${typeTwo} / ${rejectedFalse + typeTwo}件（H₀ が偽）`]
    ]);
  }

  function renderQuestion() {
    ({ shape, variance, n } = populationSettingsValues("test"));
    pop = population(shape, trueMean, variance);
    se = Math.sqrt(variance / n);
    const level = 100 - alpha;
    const cut = criticalConfidence[level];
    const z = latest ? zScore(latest.mean) : undefined;
    const close = latest && Math.abs(Math.abs(z) - cut) < 0.002;
    const formatBoundary = close ? String : value => number(value, 3);
    const [lower, upper] = limits(se, alpha);
    byId("test-sample").innerHTML = sampleDisplay(latest, standardized ? "標準化した値 z" : "", z, true, close ? String : value => number(value, 4));
    byId("test-chart").innerHTML = testPlot({ observed: latest?.mean, nullMean, se, critical: cut, alpha, standardized, approximate: shape !== "normal" });
    byId("test-raw").setAttribute("aria-pressed", String(!standardized));
    byId("test-standard").setAttribute("aria-pressed", String(standardized));
    byId("test-method").innerHTML = `<p class="note">${inferenceNote(shape)}</p>
      <p><strong>棄却域の境界までの距離 = 臨界値 × √(母分散 / 標本サイズ)</strong></p>
      <ul class="calculation-steps">
        <li>${standardErrorLine(variance, n)}</li>
        <li>境界までの距離 ≈ ${cut.toFixed(3)} × ${number(se, 6)} ≈ ${number(cut * se)}</li>
        <li>棄却域の境界　${number(nullMean)} ± 約 ${number(cut * se)}</li>
        <li>棄却域　${formatBoundary(lower)} 未満、または ${formatBoundary(upper)} より大きい範囲</li>
      </ul>
      <p class="note">判定は丸める前の境界で行います。両側 ${alpha}% の検定と ${level}% 信頼区間は、同じ臨界値（約 ${cut.toFixed(3)}）を使います。</p>`;
    byId("test-formula").innerHTML = `<p>z = (標本平均 − ${nullMean}) / √(${variance} / ${n})${latest ? ` ≈ ${number(z, close ? 9 : 4)}` : ""}。
      |z| が臨界値（約 ${cut.toFixed(3)}）を超えると棄却します。</p>`;
    for (const id of ["reject", "keep"]) byId(id).disabled = !latest || picked !== undefined;
  }

  function experimentConditions() {
    const settings = populationSettingsValues("experiment");
    const difference = Number(byId("experiment-difference").value);
    return {
      ...settings, difference,
      mean: nullMean + difference,
      significance: Number(byId("experiment-alpha").value),
      standardError: Math.sqrt(settings.variance / settings.n)
    };
  }

  function renderExperiment() {
    const { shape: experimentShape, mean, difference, variance: experimentVariance, significance, standardError } = experimentConditions();
    const [lower, upper] = limits(standardError, significance);
    const classify = value => rejects(value, [lower, upper]);
    const total = experiment.length;
    const count = experiment.filter(classify).length;
    const rate = total ? `${number(100 * count / total, 1)}%` : "—";
    const isTrue = difference === 0;
    const normal = experimentShape === "normal";
    const reference = normal ? "正規分布" : "正規近似";
    byId("experiment-case").value = String(isTrue);
    byId("experiment-difference-value").value = difference.toFixed(1);
    byId("experiment-settings").innerHTML = `<p>真の母平均 <strong>${number(mean)}</strong> ／ 仮説の母平均 ${nullMean} ／ 母分散 ${experimentVariance} ／ 有意水準 ${significance}%</p>`;
    byId("experiment-counts").innerHTML = stats([
      ["実験回数", `${number(total)}回`],
      ["棄却回数", `${number(count)}回`],
      ["棄却しなかった回数", `${number(total - count)}回`],
      ["棄却率", rate]
    ]);
    byId("experiment-chart").innerHTML = histogram(experiment,
      [Math.min(mean, nullMean) - 4.25 * standardError, Math.max(mean, nullMean) + 4.25 * standardError],
      "mean", "標本平均", [
        { mean: nullMean, sd: standardError, label: `帰無仮説の下での${reference}（実線）`, color: "#24384c" },
        { mean, sd: standardError, label: `真の母平均での${reference}（破線）`, color: colors.population, dash: "8 4" }
      ], { classify, testRegion: { lower, upper, nullMean, trueMean: mean } });
    const observed = total
      ? (isTrue ? `真の母平均は ${number(nullMean)} です。今回の ${rate} は、真の帰無仮説を誤って棄却した割合（第1種の過誤）です。`
        : `真の母平均は ${number(mean)} です。今回の実験では、基準値 ${number(nullMean)} との差を ${rate} の割合で検出しました。これは検出力の実験的な推定値です。棄却しなかった ${number(100 * (total - count) / total, 1)}% は第2種の過誤です。`)
      : (isTrue ? "両方の曲線は同じ母平均に基づくため重なります。棄却率は第1種の過誤の割合です。"
        : "棄却率は真の差を検出した割合です。実験を追加すると検出力の推定値を確認できます。");
    const calibration = normal
      ? `正規母集団で帰無仮説が真なら、実験を重ねた棄却率は有意水準 ${significance}% に近づきます。`
      : `曲線は正規近似です。標本サイズが小さいと実際のヒストグラムと曲線がずれ、帰無仮説が真でも、第1種の過誤の確率が設定した有意水準 ${significance}% からずれることがあります。`;
    byId("experiment-note").innerHTML = `<p><strong>${observed}</strong></p>
      <p class="note">${calibration} 有意水準 ${significance}% は、帰無仮説が真という条件での基準です。すべての検定の誤りの割合は、帰無仮説が真か偽かや実際の母平均によって変わります。</p>
      <p class="note">真の母平均が基準値に近いほど差は検出しにくくなります。一般に、差が大きくなるか、標本サイズを増やすと検出しやすくなります。</p>`;
  }

  function startExperiment() {
    byId("experiment-controls").innerHTML = `<div class="experiment-controls">
      ${populationSettings("experiment", initialPop())}
      ${select("experiment-alpha", "有意水準 α", alphaOptions, alpha)}
      ${select("experiment-case", "帰無仮説の真偽", [["true", "真"], ["false", "偽"]], String(nullTrue))}
      </div>
      <div class="range-setting">
        <label for="experiment-difference">真の母平均 − 仮説の母平均</label>
        <output id="experiment-difference-value" for="experiment-difference"></output>
        <input id="experiment-difference" type="range" min="-4" max="4" step="0.1" value="${trueMean - nullMean}">
      </div>`;
    const reset = () => {
      experiment.length = 0;
      renderExperiment();
    };
    for (const setting of ["shape", "variance", "size", "alpha"]) on(`experiment-${setting}`, "change", reset);
    on("experiment-case", "change", event => {
      byId("experiment-difference").value = event.target.value === "true" ? 0 : lastNonzeroDifference;
      reset();
    });
    on("experiment-difference", "input", event => {
      const value = Number(event.target.value);
      if (value !== 0) lastNonzeroDifference = value;
      reset();
    });
    renderExperiment();
  }

  function renderRelatedInterval() {
    const level = 100 - alpha;
    const bounds = confidenceInterval(latest.mean, se, level);
    const contained = includesMean(bounds, nullMean);
    const opposite = rejects(latest.mean, limits(se, alpha));
    const referenceValues = revealed ? [[nullMean, trueMean]] : [[nullMean, nullMean]];
    const title = `同じ標本から求めた ${level}% 信頼区間`;
    byId("test-interval").innerHTML = `<div class="method-note"><h3>${title}</h3>
      <p><strong>${displayedBounds(bounds, nullMean)}</strong>${shape === "normal" ? "" : "（正規近似）"}</p>
      ${intervalsPlot([bounds], intervalDomain([bounds, ...referenceValues], se, latest.mean),
        { sampleMean: latest.mean, nullMean, trueMean: revealed ? trueMean : undefined })}
      <p>仮説の母平均 ${number(nullMean)} はこの区間に${contained ? "含まれます" : "含まれません"}。${opposite ? "これは両側検定で棄却したことに対応します。" : "これは両側検定で棄却しなかったことに対応します。"}</p>
      <p class="note">母平均と基準値の差として見ると、区間は ${displayedBounds(bounds.map(value => value - nullMean), 0)} です。0からの位置と区間の広がりを見ると、どの程度の差が標本と両立するかを考えられます。</p></div>`;
  }

  function answer(choice) {
    picked = choice;
    const rejected = rejects(latest.mean, limits(se, alpha));
    const decision = rejected ? "帰無仮説を棄却する" : "帰無仮説を棄却しない";
    const explanation = rejected
      ? `帰無仮説が正しいとすると、今回のように極端な標本平均は${shape === "normal" ? "" : "正規近似では"}珍しいため、帰無仮説を棄却します。これは仮説が偽であることの証明にはなりません。有意差があっても、差の大きさは信頼区間などで読み取ります。標本サイズが大きければ、小さな差でも棄却される場合があります。`
      : "母平均が基準値と異なると判断するための十分な証拠が得られませんでした。帰無仮説が正しいと証明されたわけではありません。有意差が得られなくても、実際の差が小さいとは限りません。標本サイズが小さい場合などは、差があっても検出できないことがあります。";
    byId("test-feedback").innerHTML = `<div class="feedback"><strong class="key-result">${picked === rejected ? "検定ルールどおりです。" : "検定ルール上の正しい判断を確認しましょう。"}</strong>
      <p>観測値は${rejected ? "棄却域にあります" : "中央の領域にあります"}。検定の判断は「${decision}」です。</p><p>${explanation}</p></div>`;
    renderQuestion();
    renderRelatedInterval();
    byId("test-reveal-action").hidden = false;
    byId("new-test").disabled = true;
    byId("reveal-test").focus({ preventScroll: true });
  }

  for (const setting of ["shape", "variance", "size"]) on(`test-${setting}`, "change", renderQuestion);
  on("test-alpha", "change", event => {
    alpha = Number(event.target.value);
    renderQuestion();
  });
  on("new-test", "click", () => {
    testMode({ ...initialPop(), alpha, nullMean: randomItem([10, 20, 50]) });
    byId("new-test").focus();
  });
  on("test-draw", "click", () => {
    latest = sample(pop, n);
    for (const setting of ["draw", "alpha", "shape", "variance", "size"]) byId(`test-${setting}`).disabled = true;
    renderQuestion();
    byId("reject").focus({ preventScroll: true });
  });
  on("test-raw", "click", () => {
    standardized = false;
    renderQuestion();
  });
  on("test-standard", "click", () => {
    standardized = true;
    renderQuestion();
  });
  on("reject", "click", () => answer(true));
  on("keep", "click", () => answer(false));
  on("reveal-test", "click", () => {
    if (revealed) return;
    revealed = true;
    const rejected = rejects(latest.mean, limits(se, alpha));
    const outcome = testOutcome(nullTrue, rejected);
    testHistory.total += 1;
    testHistory.correct += Number(picked === rejected);
    testHistory[outcome] += 1;
    const comparison = [population(shape, nullMean, variance), pop];
    const scales = populationComparison(comparison);
    byId("test-reveal").innerHTML = `<div class="feedback"><strong class="key-result">真の母平均 μ = ${number(trueMean)} ／ 帰無仮説は ${nullTrue ? "真" : "偽"}</strong>
      <p>${testOutcomeText[outcome]}</p><p>検定ルールに沿って判断しても、第1種や第2種の過誤は起こります。</p></div>
      <div class="options population-comparison">${comparison.map((item, i) => `<section class="answer-graph">
        <h3>${i ? "実際の母集団" : "帰無仮説で仮定した母集団"}</h3><p>母平均 ${number(item.mean)} ／ 母分散 ${variance}</p>
        ${populationPlot(item, true, scales[i])}</section>`).join("")}</div>`;
    renderRelatedInterval();
    byId("reveal-test").disabled = true;
    byId("new-test").disabled = false;
    byId("test-repeat-panel").hidden = false;
    renderHistory();
    startExperiment();
  });
  amounts.forEach(amount => on(`test-repeat-${amount}`, "click", () => {
    const { shape: experimentShape, mean, variance: experimentVariance, n: size } = experimentConditions();
    const experimentPop = population(experimentShape, mean, experimentVariance);
    for (let i = 0; i < amount; i += 1) experiment.push(sample(experimentPop, size).mean);
    renderExperiment();
  }));
  renderHistory();
  renderQuestion();
}

const modes = { clt: cltMode, quiz: quizMode, interval: intervalMode, test: testMode };
const savedPanels = new Map();
let activeMode;
function openMode(mode) {
  if (activeMode === mode) return;
  if (activeMode) {
    const fragment = document.createDocumentFragment();
    fragment.append(...lesson.childNodes);
    savedPanels.set(activeMode, fragment);
  }
  activeMode = mode;
  lesson.setAttribute("aria-labelledby", `tab-${mode}`);
  lesson.tabIndex = 0;
  for (const tab of tabs) {
    const active = tab.dataset.mode === mode;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  if (savedPanels.has(mode)) lesson.append(savedPanels.get(mode));
  else modes[mode]();
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => openMode(tab.dataset.mode));
  tab.addEventListener("keydown", event => {
    const target = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    openMode(tabs[target].dataset.mode);
    tabs[target].focus();
  });
});
openMode("clt");

// The deferred script runs once per document, including after a reload.
try {
  const accessUrl = new URL("https://script.google.com/macros/s/AKfycbxssCIHsD-N97SHxNC_GN0ihYeC0qy-lb-EY0KmSs6Gnztaph1sITMerLVEnNWOGkYc/exec");
  accessUrl.searchParams.set("app", "sampling-statistics");
  fetch(accessUrl.href, {
    method: "GET",
    mode: "no-cors",
    cache: "no-store",
    credentials: "omit",
    keepalive: true
  }).catch(() => {});
} catch {
  // Access recording is independent of the classroom activity.
}

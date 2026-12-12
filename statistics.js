"use strict";

const distributions = {
  uniform: "一様分布",
  normal: "正規分布",
  triangle: "三角形分布",
  exponential: "指数分布",
  bimodal: "二峰性分布",
  discrete: "離散分布"
};

function normalRandom() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

function standardRandom(shape) {
  switch (shape) {
    case "uniform": return Math.sqrt(12) * (Math.random() - 0.5);
    case "normal": return normalRandom();
    case "triangle": return Math.sqrt(6) * (Math.random() - Math.random());
    case "exponential": return -Math.log(1 - Math.random()) - 1;
    case "bimodal": return (Math.random() < 0.5 ? -1 : 1) * Math.sqrt(0.84) + 0.4 * normalRandom();
    case "discrete": return (Math.floor(4 * Math.random()) - 1.5) / Math.sqrt(1.25);
    default: throw new RangeError("未知の分布");
  }
}

function populationCDF(shape, z) {
  switch (shape) {
    case "uniform": return Math.max(0, Math.min(1, 0.5 + z / Math.sqrt(12)));
    case "normal": return normalCDF(z);
    case "triangle": {
      const x = z / Math.sqrt(6);
      if (x <= -1) return 0;
      if (x >= 1) return 1;
      return x < 0 ? (1 + x) ** 2 / 2 : 1 - (1 - x) ** 2 / 2;
    }
    case "exponential": return z <= -1 ? 0 : -Math.expm1(-z - 1);
    case "bimodal": return (normalCDF((z + Math.sqrt(0.84)) / 0.4) + normalCDF((z - Math.sqrt(0.84)) / 0.4)) / 2;
    case "discrete": return [-1.5, -0.5, 0.5, 1.5].filter(value => value / Math.sqrt(1.25) < z).length / 4;
    default: throw new RangeError("未知の分布");
  }
}

function normalDensity(z) {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

// Abramowitz–Stegun 26.2.17, used for theoretical chart probabilities.
function normalCDF(z) {
  if (z === 0) return 0.5;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = normalDensity(z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z < 0 ? tail : 1 - tail;
}

function sample(population, size) {
  const sd = Math.sqrt(population.variance);
  const se = sd / Math.sqrt(size);
  const values = [];
  let total = 0;
  for (let i = 0; i < size; i += 1) {
    const z = standardRandom(population.shape);
    total += z;
    values.push(population.mean + sd * z);
  }
  return { values, mean: population.mean + se * (total / Math.sqrt(size)), z: total / Math.sqrt(size) };
}

const criticalConfidence = {
  90: 1.6448536269514722,
  95: 1.959963984540054,
  99: 2.5758293035489004
};

function confidenceInterval(mean, se, level) {
  const margin = criticalConfidence[level] * se;
  return [mean - margin, mean + margin];
}

function includesMean(bounds, mean) {
  return bounds[0] <= mean && mean <= bounds[1];
}

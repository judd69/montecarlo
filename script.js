const defaults = {
  optionType: 'call',
  paths: 20000,
  spot: 100,
  strike: 100,
  time: 1,
  rate: 0.05,
  sigma: 0.2,
  steps: 60,
};

const form = document.getElementById('pricing-form');
const fillDemoButton = document.getElementById('fill-demo');
const copyResultButton = document.getElementById('copyResult');
const installButton = document.getElementById('installButton');
const toast = document.getElementById('toast');
let deferredPrompt = null;

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.classList.remove('visible');
  }, 1600);
}

function buildResultSummary(params, mc, analyticPrice) {
  return [
    `Quantora result`,
    `Type: ${params.optionType.toUpperCase()}`,
    `Spot: ${formatMoney(params.spot)}`,
    `Strike: ${formatMoney(params.strike)}`,
    `Rate: ${formatNumber(params.rate)}`,
    `Volatility: ${formatNumber(params.sigma)}`,
    `Time: ${formatNumber(params.time)} years`,
    `MC price: ${formatMoney(mc.price)}`,
    `Analytic price: ${formatMoney(analyticPrice)}`,
    `Delta: ${formatNumber(mc.delta)}`,
    `Gamma: ${formatNumber(mc.gamma)}`,
    `Vega: ${formatNumber(mc.vega)}`,
    `Theta: ${formatNumber(mc.theta)}`,
  ].join('\n');
}

async function copyCurrentResult() {
  const params = readForm();
  const mc = monteCarloMetrics({
    ...defaults,
    ...params,
    sigma: clamp(params.sigma, 0.01, 3),
    time: clamp(params.time, 0.01, 5),
    paths: clamp(params.paths, 1000, 500000),
  });
  const analyticPrice = bsPrice(params.spot, params.strike, params.rate, params.sigma, params.time, params.optionType);
  const text = buildResultSummary({ ...defaults, ...params }, mc, analyticPrice);

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    showToast('Result copied');
  } catch (error) {
    console.error('Clipboard copy failed', error);
    showToast('Copy failed');
  }
}

function updateScenarioChart(params) {
  const canvas = document.getElementById('scenarioChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const padding = 28;

  const baseline = monteCarloMetrics(params).price;
  const bull = monteCarloMetrics({ ...params, spot: params.spot * 1.1 }).price;
  const bear = monteCarloMetrics({ ...params, spot: params.spot * 0.9 }).price;

  const values = [bear, baseline, bull];
  const min = Math.min(...values) * 0.9;
  const max = Math.max(...values) * 1.1 || 1;

  document.getElementById('scenarioBaseline').textContent = formatMoney(baseline);
  document.getElementById('scenarioBull').textContent = formatMoney(bull);
  document.getElementById('scenarioBear').textContent = formatMoney(bear);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#091824';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(160, 179, 198, 0.22)';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = padding + ((height - padding * 2) / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  const points = [
    { x: padding, y: mapValue(bear, min, max, height - padding, padding) },
    { x: width / 2, y: mapValue(baseline, min, max, height - padding, padding) },
    { x: width - padding, y: mapValue(bull, min, max, height - padding, padding) },
  ];

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  ctx.lineTo(points[1].x, points[1].y);
  ctx.lineTo(points[2].x, points[2].y);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  for (const point of points) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#a78bfa';
    ctx.fill();
  }

  ctx.fillStyle = '#a9bad3';
  ctx.font = '12px Inter, sans-serif';
  ctx.fillText('-10%', padding, height - 8);
  ctx.fillText('0%', width / 2 - 11, height - 8);
  ctx.fillText('+10%', width - padding - 24, height - 8);

  const yValue = min + (max - min) * 0.75;
  ctx.fillText(formatMoney(yValue), 12, padding + 8);

  function mapValue(value, low, high, lowerBound, upperBound) {
    const ratio = (value - low) / (high - low || 1);
    return lowerBound - ratio * (lowerBound - upperBound);
  }
}

function handleBeforeInstallPrompt(event) {
  event.preventDefault();
  deferredPrompt = event;
  if (installButton) {
    installButton.classList.remove('hidden');
  }
}

async function installApp() {
  if (!deferredPrompt) {
    showToast('Install unavailable');
    return;
  }

  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  if (installButton) {
    installButton.classList.add('hidden');
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      console.info('Service worker registration skipped in this environment.');
    });
  });
}

window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
window.addEventListener('appinstalled', () => {
  if (installButton) installButton.classList.add('hidden');
});

if (installButton) {
  installButton.addEventListener('click', installApp);
}

if (copyResultButton) {
  copyResultButton.addEventListener('click', copyCurrentResult);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function normalRandom() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function bsPhi(x) {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + p * absX);
  const erf = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX));
  return 0.5 * (1 + sign * erf);
}

function bsCdf(x) {
  return bsPhi(x);
}

function bsPdf(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function d1Value(spot, strike, rate, sigma, time) {
  return (Math.log(spot / strike) + (rate + 0.5 * sigma * sigma) * time) / (sigma * Math.sqrt(time));
}

function d2Value(spot, strike, rate, sigma, time) {
  return d1Value(spot, strike, rate, sigma, time) - sigma * Math.sqrt(time);
}

function bsPrice(spot, strike, rate, sigma, time, optionType) {
  const d1 = d1Value(spot, strike, rate, sigma, time);
  const d2 = d2Value(spot, strike, rate, sigma, time);
  const discounted = Math.exp(-rate * time);

  if (optionType === 'call') {
    return spot * bsCdf(d1) - strike * discounted * bsCdf(d2);
  }

  return strike * discounted * bsCdf(-d2) - spot * bsCdf(-d1);
}

function bsDelta(spot, strike, rate, sigma, time, optionType) {
  const d1 = d1Value(spot, strike, rate, sigma, time);
  const discount = Math.exp(-rate * time);

  if (optionType === 'call') {
    return bsCdf(d1);
  }

  return bsCdf(d1) - 1;
}

function bsGamma(spot, strike, rate, sigma, time) {
  const d1 = d1Value(spot, strike, rate, sigma, time);
  return bsPdf(d1) / (spot * sigma * Math.sqrt(time));
}

function bsVega(spot, strike, rate, sigma, time) {
  const d1 = d1Value(spot, strike, rate, sigma, time);
  return spot * bsPdf(d1) * Math.sqrt(time) * Math.exp(-rate * time);
}

function bsTheta(spot, strike, rate, sigma, time, optionType) {
  const d1 = d1Value(spot, strike, rate, sigma, time);
  const d2 = d2Value(spot, strike, rate, sigma, time);
  const discounted = Math.exp(-rate * time);
  const term1 = -(spot * bsPdf(d1) * sigma) / (2 * Math.sqrt(time));
  const term2 = -rate * strike * discounted * bsCdf(d2);
  const term3 = rate * spot * bsCdf(d1);

  if (optionType === 'call') {
    return term1 - term2;
  }

  return term1 + term3;
}

function payoff(st, strike, optionType) {
  if (optionType === 'call') return Math.max(st - strike, 0);
  return Math.max(strike - st, 0);
}

function estimateSinglePrice(params, randomNumbers) {
  const { spot, strike, rate, sigma, time, optionType } = params;
  let total = 0;

  for (const z of randomNumbers) {
    const drift = (rate - 0.5 * sigma * sigma) * time;
    const logTerminal = Math.log(spot) + drift + sigma * Math.sqrt(time) * z;
    const terminalValue = Math.exp(logTerminal);
    const discountedPayoff = Math.exp(-rate * time) * payoff(terminalValue, strike, optionType);
    total += discountedPayoff;
  }

  return total / randomNumbers.length;
}

function pathwiseDeltaEstimate(params, randomNumbers) {
  const { spot, strike, rate, sigma, time, optionType } = params;
  let total = 0;

  for (const z of randomNumbers) {
    const drift = (rate - 0.5 * sigma * sigma) * time;
    const logTerminal = Math.log(spot) + drift + sigma * Math.sqrt(time) * z;
    const terminalValue = Math.exp(logTerminal);
    const isInTheMoney = optionType === 'call' ? terminalValue > strike : terminalValue < strike;
    const sign = optionType === 'call' ? 1 : -1;

    if (isInTheMoney) {
      total += sign * Math.exp(-rate * time) * (terminalValue / spot);
    }
  }

  return total / randomNumbers.length;
}

function monteCarloMetrics(params) {
  const randomNumbers = Array.from({ length: params.paths }, normalRandom);
  const basePrice = estimateSinglePrice(params, randomNumbers);
  const deltaEstimate = pathwiseDeltaEstimate(params, randomNumbers);

  const hSpot = Math.max(params.spot * 0.01, 0.5);
  const priceUp = estimateSinglePrice({ ...params, spot: params.spot + hSpot }, randomNumbers);
  const priceDown = estimateSinglePrice({ ...params, spot: Math.max(params.spot - hSpot, 0.1) }, randomNumbers);
  const gammaEstimate = (priceUp - 2 * basePrice + priceDown) / (hSpot * hSpot);

  const hSigma = 0.001;
  const sigmaUp = estimateSinglePrice({ ...params, sigma: params.sigma + hSigma }, randomNumbers);
  const sigmaDown = estimateSinglePrice({ ...params, sigma: Math.max(params.sigma - hSigma, 0.001) }, randomNumbers);
  const vegaEstimate = (sigmaUp - sigmaDown) / (2 * hSigma);

  const hT = 0.01;
  const timeUp = estimateSinglePrice({ ...params, time: Math.min(params.time + hT, 10) }, randomNumbers);
  const timeDown = estimateSinglePrice({ ...params, time: Math.max(params.time - hT, 0.01) }, randomNumbers);
  const thetaEstimate = (timeUp - timeDown) / (2 * hT);

  return {
    price: basePrice,
    delta: deltaEstimate,
    gamma: gammaEstimate,
    vega: vegaEstimate,
    theta: thetaEstimate,
  };
}

function formatMoney(value) {
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
}

function formatNumber(value) {
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function readForm() {
  return {
    optionType: document.getElementById('optionType').value,
    paths: Number(document.getElementById('paths').value),
    spot: Number(document.getElementById('spot').value),
    strike: Number(document.getElementById('strike').value),
    time: Number(document.getElementById('time').value),
    rate: Number(document.getElementById('rate').value),
    sigma: Number(document.getElementById('volatility').value),
    steps: Number(document.getElementById('steps').value),
  };
}

function renderSummary(params) {
  const mc = monteCarloMetrics(params);
  const analyticPrice = bsPrice(params.spot, params.strike, params.rate, params.sigma, params.time, params.optionType);
  const analyticDelta = bsDelta(params.spot, params.strike, params.rate, params.sigma, params.time, params.optionType);
  const analyticGamma = bsGamma(params.spot, params.strike, params.rate, params.sigma, params.time);
  const analyticVega = bsVega(params.spot, params.strike, params.rate, params.sigma, params.time);
  const analyticTheta = bsTheta(params.spot, params.strike, params.rate, params.sigma, params.time, params.optionType);

  document.getElementById('priceValue').textContent = formatMoney(mc.price);
  document.getElementById('deltaValue').textContent = formatNumber(mc.delta);
  document.getElementById('gammaValue').textContent = formatNumber(mc.gamma);
  document.getElementById('vegaValue').textContent = formatNumber(mc.vega);
  document.getElementById('thetaValue').textContent = formatNumber(mc.theta);

  document.getElementById('mcBenchmark').textContent = formatMoney(mc.price);
  document.getElementById('bsBenchmark').textContent = formatMoney(analyticPrice);
  document.getElementById('diffBenchmark').textContent = formatMoney(mc.price - analyticPrice);

  document.getElementById('hero-price').textContent = formatMoney(mc.price);
  document.getElementById('hero-delta').textContent = formatNumber(mc.delta);
  document.getElementById('hero-gamma').textContent = formatNumber(mc.gamma);
  document.getElementById('hero-vega').textContent = formatNumber(mc.vega);

  updateScenarioChart(params);

  if (typeof renderMathInElement === 'function') {
    renderMathInElement(document.body, {
      delimiters: [{ left: '$$', right: '$$', display: true }],
      throwOnError: false,
    });
  }

  const detail = [
    `MC price: ${formatMoney(mc.price)}`,
    `Analytic price: ${formatMoney(analyticPrice)}`,
    `Delta: ${formatNumber(mc.delta)} / ${formatNumber(analyticDelta)}`,
    `Gamma: ${formatNumber(mc.gamma)} / ${formatNumber(analyticGamma)}`,
    `Vega: ${formatNumber(mc.vega)} / ${formatNumber(analyticVega)}`,
    `Theta: ${formatNumber(mc.theta)} / ${formatNumber(analyticTheta)}`,
  ];

  console.info(detail.join(' | '));
}

function fillDemo() {
  document.getElementById('optionType').value = 'call';
  document.getElementById('paths').value = 25000;
  document.getElementById('spot').value = 100;
  document.getElementById('strike').value = 100;
  document.getElementById('time').value = 1;
  document.getElementById('rate').value = 0.05;
  document.getElementById('volatility').value = 0.2;
  document.getElementById('steps').value = 60;
  renderSummary(readForm());
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const params = readForm();
  renderSummary({
    ...defaults,
    ...params,
    sigma: clamp(params.sigma, 0.01, 3),
    time: clamp(params.time, 0.01, 5),
    paths: clamp(params.paths, 1000, 500000),
  });
});

fillDemoButton.addEventListener('click', fillDemo);
fillDemo();

import '@carbon/charts/styles.css';
import './style.css';
import { LineChart, ScaleTypes } from '@carbon/charts';
import * as ort from 'onnxruntime-web/wasm';
import init, {
  finalize_analysis,
  prepare_analysis,
  restore_analysis,
  sample_manifest
} from '../pkg/loafline.js';
import { CURVE_POINTS, MAX_INPUT_BYTES, type Analysis, type PreparedAnalysis } from './generated/contracts';
import { loafGeometry, pointLabel, requireChartHost, statusTone } from './presentation';

const STORAGE_KEY = 'loafline:accepted:v1';
const app = document.querySelector<HTMLDivElement>('#app')!;
let model: ort.InferenceSession | null = null;
let accepted: Analysis | null = null;
let chart: LineChart | null = null;

app.innerHTML = `
  <header class="masthead">
    <a class="brand" href="#top" aria-label="Loafline home"><span class="brand-mark" aria-hidden="true">L</span>Loafline</a>
    <p>Baseline-first proofing, entirely in your browser.</p>
    <a class="source-link" href="https://github.com/nicholas-ruest/loafline">MIT source ↗</a>
  </header>
  <main id="workspace" tabindex="-1">
    <section class="hero" id="top">
      <div class="hero-copy">
        <p class="eyebrow">A clearer second look at your dough</p>
        <h1>See what changed.<br><em>Keep the reference honest.</em></h1>
        <p class="lede">Loafline separates a familiar proofing curve from the smaller residual signal a model adds—then abstains when your session is too different to compare.</p>
        <div class="hero-actions">
          <button id="sample" class="button button-primary">Open a sample proof</button>
          <label class="button button-secondary" for="file">Import session JSON</label>
          <input id="file" type="file" accept="application/json,.json" />
        </div>
        <p class="privacy-note"><span aria-hidden="true">●</span> No account, upload, tracking, or remote inference.</p>
      </div>
      <div class="hero-orbit" aria-label="Animated baseline and residual explainer">
        <svg viewBox="0 0 480 390" role="img">
          <title>Observed dough rise around a baseline contour</title>
          <desc>A warm loaf shape rises above a dotted reference contour while small residual marks orbit it.</desc>
          <defs><radialGradient id="warm"><stop stop-color="#ffd99a"/><stop offset="1" stop-color="#a84f2a"/></radialGradient></defs>
          <path class="hero-ghost" d="M78 293 C106 200 163 151 240 151 C317 151 375 200 402 293" />
          <path class="hero-loaf" d="M66 306 C93 183 159 111 240 111 C322 111 388 183 414 306 Z" fill="url(#warm)" />
          <g class="hero-bubbles" fill="#fff1cd"><circle cx="167" cy="222" r="10"/><circle cx="251" cy="184" r="14"/><circle cx="321" cy="239" r="8"/><circle cx="223" cy="263" r="7"/></g>
          <g class="orbit-dots" fill="#e5ff80"><circle cx="88" cy="124" r="5"/><circle cx="399" cy="145" r="5"/><circle cx="363" cy="78" r="4"/></g>
          <text x="48" y="354">reference</text><line x1="115" y1="349" x2="165" y2="349" class="legend-ghost"/>
          <text x="280" y="354">observed + residual</text>
        </svg>
      </div>
    </section>

    <section class="workspace-shell" aria-labelledby="workspace-title">
      <div class="input-panel">
        <div class="section-heading">
          <div><p class="eyebrow">Session input</p><h2 id="workspace-title">Reference + current proof</h2></div>
          <span class="local-pill">local only</span>
        </div>
        <textarea id="manifest" spellcheck="false" aria-label="Proofing session JSON" placeholder="Open the sample or import a bounded JSON session."></textarea>
        <div class="input-actions">
          <button id="analyze" class="button button-primary">Compare this proof</button>
          <button id="clear" class="text-button">Clear input</button>
          <span id="bytes">0 / 256 KiB</span>
        </div>
        <div id="error" class="message error" role="alert" hidden></div>
      </div>

      <div class="result-panel" id="result" aria-live="polite">
        <div class="empty-state">
          <div class="empty-ring" aria-hidden="true"><span></span></div>
          <p class="eyebrow">Ready when your dough is</p>
          <h2>Open a sample to see the comparison lens.</h2>
          <p>Your last accepted analysis stays visible if a later import is malformed, oversized, unsupported, or the model runtime fails.</p>
        </div>
      </div>
    </section>

    <section class="method-strip" aria-labelledby="method-title">
      <div><p class="eyebrow">What the lens does</p><h2 id="method-title">One observation, three accountable layers.</h2></div>
      <ol>
        <li><span>01</span><strong>Align sensors</strong><p>Calibrate instrument spaces before comparing readings.</p></li>
        <li><span>02</span><strong>Keep the baseline</strong><p>The empirical reference remains visible and rerunnable.</p></li>
        <li><span>03</span><strong>Bound the residual</strong><p>Show only the added signal and abstain outside support.</p></li>
      </ol>
    </section>
  </main>
  <footer><span>Loafline · MIT licensed</span><span>Not a food-safety or doneness instrument.</span></footer>
`;

const manifestInput = document.querySelector<HTMLTextAreaElement>('#manifest')!;
const errorBox = document.querySelector<HTMLDivElement>('#error')!;
const result = document.querySelector<HTMLDivElement>('#result')!;
const byteCounter = document.querySelector<HTMLSpanElement>('#bytes')!;
const analyzeButton = document.querySelector<HTMLButtonElement>('#analyze')!;

function baseUrl(path: string): string {
  return new URL(path, document.baseURI).toString();
}

function setError(message: string): void {
  errorBox.hidden = false;
  errorBox.textContent = `${message} Last accepted view preserved.`;
}

function clearError(): void {
  errorBox.hidden = true;
  errorBox.textContent = '';
}

function updateBytes(): void {
  const bytes = new TextEncoder().encode(manifestInput.value).length;
  byteCounter.textContent = `${(bytes / 1024).toFixed(1)} / 256 KiB`;
  byteCounter.classList.toggle('over', bytes > MAX_INPUT_BYTES);
}

async function loadModel(): Promise<ort.InferenceSession> {
  if (model) return model;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = baseUrl('ort/');
  model = await ort.InferenceSession.create(baseUrl('model/residual.onnx'), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all'
  });
  return model;
}

async function analyze(): Promise<void> {
  clearError();
  const raw = manifestInput.value;
  if (new TextEncoder().encode(raw).length > MAX_INPUT_BYTES) {
    setError('Input exceeds the 256 KiB bound; no analysis was attempted.');
    return;
  }
  analyzeButton.disabled = true;
  analyzeButton.textContent = 'Comparing…';
  try {
    const preparedJson = prepare_analysis(raw);
    const prepared = JSON.parse(preparedJson) as PreparedAnalysis;
    if (prepared.model_inputs.length !== 6) throw new Error('Rust returned an incompatible model-input contract.');
    const runtime = await loadModel();
    const output = await runtime.run({
      features: new ort.Tensor('float32', Float32Array.from(prepared.model_inputs), [1, 6])
    });
    const tensor = output.residuals;
    if (!tensor || tensor.data.length !== CURVE_POINTS) throw new Error('ONNX Runtime returned an incompatible residual shape.');
    const finalized = finalize_analysis(preparedJson, JSON.stringify(Array.from(tensor.data as Float32Array)));
    const analysis = JSON.parse(finalized) as Analysis;
    accepted = analysis;
    localStorage.setItem(STORAGE_KEY, finalized);
    renderAnalysis(analysis);
  } catch (error) {
    setError(error instanceof Error ? error.message : String(error));
  } finally {
    analyzeButton.disabled = false;
    analyzeButton.textContent = 'Compare this proof';
  }
}

function renderAnalysis(analysis: Analysis): void {
  chart?.destroy();
  chart = null;
  result.innerHTML = `
    <div class="result-heading">
      <div><p class="eyebrow">Accepted comparison</p><h2>${escapeHtml(analysis.title)}</h2></div>
      <span class="status ${analysis.status.toLowerCase()}">${statusTone(analysis)}</span>
    </div>
    <p class="summary">${escapeHtml(analysis.summary)}</p>
    <div class="metrics">
      <div><span>sensor alignment</span><strong>${Math.round(analysis.alignment_confidence * 100)}%</strong></div>
      <div><span>temporal distance</span><strong>${analysis.temporal_distance.toFixed(2)}</strong></div>
      <div><span>band radius</span><strong>±${analysis.conformal_radius_mm.toFixed(1)} mm</strong></div>
    </div>
    <div class="loaf-stage">
      <svg id="loaf" viewBox="0 0 520 310" role="img" aria-labelledby="loaf-title loaf-desc"></svg>
      <div class="point-copy"><strong id="point-value"></strong><span id="point-detail"></span></div>
    </div>
    <label class="time-label" for="time">Move through the proof <span id="time-value"></span></label>
    <input id="time" type="range" min="0" max="${analysis.points.length - 1}" value="${analysis.points.length - 1}" step="1" />
    <div class="chart-wrap"><div id="chart" aria-label="Reference, observed, and residual prediction line chart"></div></div>
    ${analysis.support_reasons.length ? `<div class="message warning"><strong>Why the model abstained</strong><ul>${analysis.support_reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join('')}</ul></div>` : ''}
    <details><summary>Assumptions and receipt</summary><ul>${analysis.assumptions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul><code>${analysis.receipt_hash}</code></details>
    <div class="result-actions"><button id="export" class="button button-secondary">Export accepted receipt</button><button id="forget" class="text-button">Forget saved result</button></div>
  `;

  const slider = document.querySelector<HTMLInputElement>('#time')!;
  const update = (): void => {
    renderLoaf(analysis, Number(slider.value));
  };
  slider.addEventListener('input', update);
  update();
  renderChart(analysis);
  document.querySelector<HTMLButtonElement>('#export')!.addEventListener('click', exportReceipt);
  document.querySelector<HTMLButtonElement>('#forget')!.addEventListener('click', forgetResult);
}

function renderLoaf(analysis: Analysis, index: number): void {
  const point = analysis.points[index]!;
  const geometry = loafGeometry(point);
  const svg = document.querySelector<SVGSVGElement>('#loaf')!;
  const baseY = 262;
  const observedTop = baseY - geometry.height * 1.7;
  const ghostTop = baseY - geometry.ghostHeight * 1.7;
  const bubbles = Array.from({ length: geometry.bubbles }, (_, bubble) => {
    const x = 150 + ((bubble * 71) % 220);
    const span = Math.max(20, baseY - observedTop - 32);
    const y = observedTop + 24 + ((bubble * 43) % span);
    return `<circle cx="${x}" cy="${y}" r="${5 + (bubble % 4)}"/>`;
  }).join('');
  svg.innerHTML = `
    <title id="loaf-title">Proof cross-section at ${Math.round(point.minute)} minutes</title>
    <desc id="loaf-desc">${pointLabel(point)}. The solid loaf is observed; the dotted contour is the reference.</desc>
    <defs><linearGradient id="crumb" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffdca6"/><stop offset="1" stop-color="#bd5f35"/></linearGradient></defs>
    <path class="baseline-contour" d="M92 ${baseY} C118 ${ghostTop} 182 ${ghostTop - 22} 260 ${ghostTop - 22} C338 ${ghostTop - 22} 402 ${ghostTop} 428 ${baseY}"/>
    <path class="observed-loaf" d="M80 ${baseY} C107 ${observedTop + 24} 174 ${observedTop} 260 ${observedTop} C346 ${observedTop} 413 ${observedTop + 24} 440 ${baseY} Z" fill="url(#crumb)"/>
    <g class="crumb-bubbles">${bubbles}</g>
    <line class="residual-mark" x1="455" y1="${ghostTop}" x2="455" y2="${observedTop}"/><circle class="residual-dot" cx="455" cy="${observedTop}" r="5"/>
    <text x="468" y="${(ghostTop + observedTop) / 2}">${point.residual_mm >= 0 ? '+' : ''}${point.residual_mm.toFixed(1)}</text>
    <line x1="62" y1="${baseY}" x2="458" y2="${baseY}" class="bench-line"/>
  `;
  document.querySelector<HTMLElement>('#point-value')!.textContent = `${point.observed_mm.toFixed(1)} mm observed`;
  document.querySelector<HTMLElement>('#point-detail')!.textContent = `Reference ${point.baseline_mm.toFixed(1)} · residual ${point.residual_mm >= 0 ? '+' : ''}${point.residual_mm.toFixed(1)} · band ${point.lower_mm.toFixed(1)}–${point.upper_mm.toFixed(1)}`;
  document.querySelector<HTMLElement>('#time-value')!.textContent = `${Math.round(point.minute)} minutes`;
}

function renderChart(analysis: Analysis): void {
  const data = analysis.points.flatMap((point) => [
    { group: 'Observed', date: point.minute, value: point.observed_mm },
    { group: 'Reference', date: point.minute, value: point.baseline_mm },
    { group: 'Baseline + residual', date: point.minute, value: point.predicted_mm }
  ]);
  chart = new LineChart(requireChartHost(document.querySelector<HTMLDivElement>('#chart')), {
    data,
    options: {
      title: 'Rise over normalized proof time',
      axes: {
        bottom: { title: 'Minutes', mapsTo: 'date', scaleType: ScaleTypes.LINEAR },
        left: { title: 'Rise (mm)', mapsTo: 'value', scaleType: ScaleTypes.LINEAR }
      },
      curve: 'curveMonotoneX',
      height: '280px',
      toolbar: { enabled: false },
      points: { enabled: true, radius: 3 }
    }
  });
}

function escapeHtml(value: string): string {
  const span = document.createElement('span');
  span.textContent = value;
  return span.innerHTML;
}

function exportReceipt(): void {
  if (!accepted) return;
  const blob = new Blob([JSON.stringify(accepted, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `loafline-${accepted.session_id}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function forgetResult(): void {
  localStorage.removeItem(STORAGE_KEY);
  accepted = null;
  chart?.destroy();
  result.innerHTML = '<div class="empty-state"><p class="eyebrow">Saved state cleared</p><h2>Your next accepted comparison will appear here.</h2><p>The current input was not changed.</p></div>';
}

document.querySelector<HTMLButtonElement>('#sample')!.addEventListener('click', () => {
  manifestInput.value = JSON.stringify(JSON.parse(sample_manifest()), null, 2);
  updateBytes();
  void analyze();
});
document.querySelector<HTMLButtonElement>('#analyze')!.addEventListener('click', () => void analyze());
document.querySelector<HTMLButtonElement>('#clear')!.addEventListener('click', () => {
  manifestInput.value = '';
  updateBytes();
  manifestInput.focus();
});
manifestInput.addEventListener('input', updateBytes);
async function handleFile(event: Event): Promise<void> {
  const file = (event.currentTarget as HTMLInputElement).files?.[0];
  if (!file) return;
  if (file.size > MAX_INPUT_BYTES) {
    setError('That file exceeds the 256 KiB bound; it was not read.');
    return;
  }
  manifestInput.value = await file.text();
  updateBytes();
  void analyze();
}
document.querySelector<HTMLInputElement>('#file')!.addEventListener('change', (event) => {
  void handleFile(event);
});

async function boot(): Promise<void> {
  try {
    await init();
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const restored = restore_analysis(stored);
      accepted = JSON.parse(restored) as Analysis;
      renderAnalysis(accepted);
    }
  } catch (error) {
    setError(`Rust/WASM could not start: ${error instanceof Error ? error.message : String(error)}`);
    analyzeButton.disabled = true;
  }
}

updateBytes();
void boot();

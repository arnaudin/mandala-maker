import { DEFAULT_PARAMS, MandalaParams, PALETTES, defaultRingSeed, generate } from '../core';

interface UIState extends MandalaParams {
  ringSeeds: (number | null)[];
  lockedRings: boolean[];
}

const state: UIState = {
  ...DEFAULT_PARAMS,
  ringSeeds: Array(DEFAULT_PARAMS.rings + 1).fill(null),
  lockedRings: Array(DEFAULT_PARAMS.rings + 1).fill(false),
};

let currentSvg = '';
let targetId: string | null = null;
let targetName = '';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const randSeed = (): number => Math.floor(Math.random() * 1_000_000_000);

/** Keep per-ring arrays sized to rings+1 (index 0 = center medallion). */
function ensureRingArrays(): void {
  const n = state.rings + 1;
  while (state.ringSeeds.length < n) state.ringSeeds.push(null);
  while (state.lockedRings.length < n) state.lockedRings.push(false);
  state.ringSeeds.length = n;
  state.lockedRings.length = n;
}

function render(): void {
  ensureRingArrays();
  const t0 = performance.now();
  const res = generate(state);
  currentSvg = res.svg;
  $('preview').innerHTML = res.svg.replace(
    /width="[\d.]+" height="[\d.]+"/,
    'width="100%" height="100%"',
  );
  const target = targetId ? ` · updating “${targetName}”` : '';
  $('meta').textContent = `${res.cellCount} cells · seed ${state.seed} · ${(
    performance.now() - t0
  ).toFixed(0)}ms${target}`;
  $('insert').textContent = targetId ? 'Update selected' : 'Insert into Figma';
  $('insertNew').classList.toggle('hide', !targetId);
  const usesColor = state.style !== 'bw';
  $('themeRow').classList.toggle('hide', !usesColor);
  $('strategyRow').classList.toggle('hide', !usesColor);
  renderChips();
}

const ICON_LOCKED =
  '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5.5" width="7" height="5" rx="1"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg>';
const ICON_UNLOCKED =
  '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5.5" width="7" height="5" rx="1"/><path d="M4 5.5V4a2 2 0 0 1 3.7-1"/></svg>';

// --- Ring chips: click number = reroll that ring, click padlock = lock it ---
function renderChips(): void {
  const host = $('ringChips');
  host.innerHTML = '';
  for (let i = 0; i <= state.rings; i++) {
    const chip = document.createElement('div');
    chip.className = 'chip' + (state.lockedRings[i] ? ' locked' : '');
    const die = document.createElement('button');
    die.className = 'die';
    die.textContent = i === 0 ? 'C' : String(i);
    die.title = i === 0 ? 'Reroll center medallion' : `Reroll ring ${i}`;
    die.addEventListener('click', () => {
      pushHistory();
      state.ringSeeds[i] = randSeed();
      render();
    });
    const lock = document.createElement('button');
    lock.className = 'lock';
    lock.innerHTML = state.lockedRings[i] ? ICON_LOCKED : ICON_UNLOCKED;
    lock.title = state.lockedRings[i] ? 'Unlock (include in Shuffle)' : 'Lock (survive Shuffle)';
    lock.addEventListener('click', () => {
      state.lockedRings[i] = !state.lockedRings[i];
      // materialize the seed so the lock survives future master-seed changes
      if (state.lockedRings[i] && state.ringSeeds[i] == null) {
        state.ringSeeds[i] = defaultRingSeed(state.seed, i);
      }
      renderChips();
    });
    chip.append(die, lock);
    host.appendChild(chip);
  }
}

// --- History: snapshots of the state you were on before shuffles/rerolls ---
const history: { params: UIState; svg: string }[] = [];

function pushHistory(): void {
  if (history[0] && history[0].svg === currentSvg) return;
  history.unshift({ params: JSON.parse(JSON.stringify(state)) as UIState, svg: currentSvg });
  if (history.length > 8) history.pop();
  renderHistory();
}

function renderHistory(): void {
  $('historyRow').classList.toggle('hide', history.length === 0);
  const host = $('history');
  host.innerHTML = '';
  for (const entry of history) {
    const img = document.createElement('img');
    img.className = 'thumb';
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(entry.svg);
    img.title = `Back to seed ${entry.params.seed}`;
    img.addEventListener('click', () => {
      Object.assign(state, JSON.parse(JSON.stringify(entry.params)));
      applyState();
      render();
    });
    host.appendChild(img);
  }
}

/** Push current state into every control (hydrate / history restore). */
function applyState(): void {
  ensureRingArrays();
  for (const id of ['symmetry', 'rings', 'strokeWidth', 'diameter', 'seed'] as const) {
    const el = $<HTMLInputElement>(id);
    el.value = String(state[id]);
    const val = document.getElementById(`${id}Val`);
    if (val) val.textContent = el.value;
  }
  $<HTMLSelectElement>('spacing').value = state.spacing;
  $<HTMLSelectElement>('colorStrategy').value = state.colorStrategy;
  for (const segId of ['style', 'complexity', 'rotation', 'arc'] as const) {
    $(segId)
      .querySelectorAll('button')
      .forEach((b) => b.classList.toggle('on', b.dataset.v === state[segId]));
  }
  $('themes')
    .querySelectorAll<HTMLElement>('.swatch')
    .forEach((s) => s.classList.toggle('on', s.dataset.id === state.themeId));
}

window.onmessage = (e: MessageEvent) => {
  const msg = e.data?.pluginMessage;
  if (!msg) return;
  if (msg.type === 'hydrate' && msg.params) {
    Object.assign(state, msg.params);
    applyState();
    render();
  } else if (msg.type === 'target') {
    const changed = msg.nodeId !== targetId;
    targetId = msg.nodeId ?? null;
    targetName = msg.name ?? '';
    if (targetId && changed && msg.params) {
      Object.assign(state, msg.params);
      applyState();
    }
    render();
  }
};

// Theme swatches
const themes = $('themes');
for (const p of PALETTES) {
  const sw = document.createElement('div');
  sw.className = 'swatch' + (p.id === state.themeId ? ' on' : '');
  sw.title = p.name;
  sw.dataset.id = p.id;
  for (const c of p.colors.slice(0, 4)) {
    const bar = document.createElement('i');
    bar.style.background = c;
    sw.appendChild(bar);
  }
  sw.addEventListener('click', () => {
    themes.querySelectorAll('.swatch').forEach((s) => s.classList.remove('on'));
    sw.classList.add('on');
    state.themeId = p.id;
    render();
  });
  themes.appendChild(sw);
}

function bindSlider(id: 'symmetry' | 'rings' | 'strokeWidth' | 'seed'): void {
  const el = $<HTMLInputElement>(id);
  el.addEventListener('input', () => {
    (state as unknown as Record<string, unknown>)[id] = Number(el.value);
    const val = document.getElementById(`${id}Val`);
    if (val) val.textContent = el.value;
    // A manual master-seed edit rerolls everything that isn't locked
    if (id === 'seed') {
      state.ringSeeds = state.ringSeeds.map((v, i) => (state.lockedRings[i] ? v : null));
    }
    render();
  });
}

/** Size commits on change (blur/Enter) so a half-typed "8" on the way to
 *  "800" doesn't render, and the field shows the clamped value it will use. */
function bindDimension(id: 'diameter'): void {
  const el = $<HTMLInputElement>(id);
  el.addEventListener('change', () => {
    const v = Math.min(4000, Math.max(100, Math.round(Number(el.value) || state[id])));
    el.value = String(v);
    state[id] = v;
    render();
  });
}

function bindSelect(id: 'spacing' | 'colorStrategy'): void {
  const el = $<HTMLSelectElement>(id);
  el.addEventListener('change', () => {
    (state as unknown as Record<string, unknown>)[id] = el.value;
    render();
  });
}

function bindSegmented(id: 'style' | 'complexity' | 'rotation' | 'arc'): void {
  const seg = $(id);
  seg.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      seg.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
      btn.classList.add('on');
      (state as unknown as Record<string, unknown>)[id] = btn.dataset.v;
      render();
    });
  });
}

bindSlider('symmetry');
bindSlider('rings');
bindSlider('strokeWidth');
bindDimension('diameter');
bindSlider('seed');
bindSelect('spacing');
bindSelect('colorStrategy');
bindSegmented('style');
bindSegmented('complexity');
bindSegmented('rotation');
bindSegmented('arc');

$('shuffle').addEventListener('click', () => {
  pushHistory();
  if (state.lockedRings.some(Boolean)) {
    // Locked rings keep their look; everything unlocked rerolls. The master
    // seed stays put so the layout skeleton (radii, shape classes) is stable.
    state.ringSeeds = state.ringSeeds.map((v, i) =>
      state.lockedRings[i] ? (v ?? defaultRingSeed(state.seed, i)) : randSeed(),
    );
  } else {
    state.seed = randSeed();
    state.ringSeeds = state.ringSeeds.map(() => null);
    $<HTMLInputElement>('seed').value = String(state.seed);
  }
  render();
});

function send(type: 'insert' | 'update'): void {
  parent.postMessage(
    {
      pluginMessage: {
        type,
        nodeId: targetId,
        svg: currentSvg,
        seed: state.seed,
        style: state.style,
        params: { ...state },
      },
    },
    '*',
  );
}

$('insert').addEventListener('click', () => send(targetId ? 'update' : 'insert'));
// With a mandala selected the main button updates it; this adds a new one instead.
$('insertNew').addEventListener('click', () => send('insert'));

render();

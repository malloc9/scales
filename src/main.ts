import './style.css';
import { playChord, playNote, playSequence } from './audio';
import { FAMILIES, SCALE_BY_ID } from './catalog';
import { keySignature, parentMajor, relativeMinor, renderCircle, signatureText } from './circle';
import { INSTRUMENTS, renderFretboard, type FretLabels } from './fretboard';
import { renderKeyboard } from './keyboard';
import {
  CHORD_QUALITIES,
  ROOTS,
  SCALES,
  buildChord,
  buildScale,
  chroma,
  diatonicChords,
  neutralName,
  prettyDegree,
  prettyNote,
  stepFormula,
  suggestScales,
  type Chord,
  type MatchGroup,
  type Scale,
} from './theory';

// ---------- state (mirrored in the URL) ----------

interface ChordInput {
  root: string;
  quality: string;
}

type View = 'piano' | 'guitar' | 'bass';
const VIEWS: [View, string][] = [['piano', 'Piano'], ['guitar', 'Guitar'], ['bass', 'Bass']];

interface State {
  root: string;
  scale: string;
  view: View;
  labels: FretLabels;
  chords: ChordInput[];
}

function readState(): State {
  const p = new URLSearchParams(location.search);
  const root = p.get('root') ?? 'C';
  const scale = p.get('scale') ?? 'major';
  const chords = (p.get('chords') ?? '')
    .split(',')
    .filter(Boolean)
    .map((s) => {
      const [r, q] = s.split(':');
      return { root: r, quality: q ?? 'maj' };
    })
    .filter((c) => ROOTS.includes(c.root) && CHORD_QUALITIES.some((q) => q.id === c.quality));
  const view = p.get('view') as View;
  return {
    root: ROOTS.includes(root) ? root : 'C',
    scale: SCALE_BY_ID[scale] ? scale : 'major',
    view: VIEWS.some(([v]) => v === view) ? view : 'piano',
    labels: p.get('labels') === 'degrees' ? 'degrees' : 'notes',
    chords,
  };
}

function writeState() {
  const p = new URLSearchParams({ root: state.root, scale: state.scale });
  if (state.view !== 'piano') p.set('view', state.view);
  if (state.labels !== 'notes') p.set('labels', state.labels);
  if (state.chords.length) p.set('chords', state.chords.map((c) => `${c.root}:${c.quality}`).join(','));
  history.replaceState(null, '', `?${p}`);
}

const state = readState();

// ---------- tiny DOM helper ----------

type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | boolean | EventListener> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false) e.setAttribute(k, String(v));
  }
  for (const c of children) if (c) e.append(c);
  return e;
}

const $ = (id: string) => document.getElementById(id)!;

// ---------- midi helpers ----------

const scaleMidis = (s: Scale) => {
  const base = 60 + chroma(s.root);
  return [...s.notes.map((n) => base + n.degree.semitones), base + 12];
};

const chordMidis = (c: Chord) => {
  const base = 48 + chroma(c.root);
  return c.quality.degrees.map((_, i) => base + ((c.chromas[i] - chroma(c.root) + 12) % 12));
};

// ---------- visualizer ----------

function rootOptions(selected: string) {
  return ROOTS.map((r) => h('option', { value: r, selected: r === selected }, prettyNote(r)));
}

function initVisualizerControls() {
  const rootSel = $('root') as HTMLSelectElement;
  rootSel.append(...rootOptions(state.root));
  rootSel.addEventListener('change', () => {
    state.root = rootSel.value;
    renderVisualizer();
  });

  const scaleSel = $('scale') as HTMLSelectElement;
  for (const fam of Object.values(FAMILIES)) {
    const group = h('optgroup', { label: fam.name });
    for (const s of SCALES.filter((x) => x.family === fam.id)) {
      group.append(h('option', { value: s.id }, s.name));
    }
    scaleSel.append(group);
  }
  scaleSel.value = state.scale;
  scaleSel.addEventListener('change', () => {
    state.scale = scaleSel.value;
    renderVisualizer();
  });

  const viewCtl = $('view');
  for (const [v, label] of VIEWS) {
    viewCtl.append(
      h('button', {
        type: 'button', role: 'radio', 'data-view': v,
        onclick: () => {
          state.view = v;
          renderVisualizer();
        },
      }, label),
    );
  }
  const labelsSel = $('labels') as HTMLSelectElement;
  labelsSel.value = state.labels;
  labelsSel.addEventListener('change', () => {
    state.labels = labelsSel.value as FretLabels;
    renderVisualizer();
  });

  $('play-scale').addEventListener('click', () => playSequence(scaleMidis(buildScale(state.root, state.scale))));
}

function renderVisualizer() {
  writeState();
  ($('root') as HTMLSelectElement).value = state.root;
  ($('scale') as HTMLSelectElement).value = state.scale;

  const scale = buildScale(state.root, state.scale);
  const rootC = chroma(scale.root);
  const preferFlats = scale.notes.some((n) => n.note.includes('b')) || scale.root.includes('b');

  $('scale-title').textContent = `${prettyNote(scale.root)} ${scale.def.name}`;
  $('scale-notes').textContent = scale.notes.map((n) => prettyNote(n.note)).join('  ');
  $('formula').textContent = stepFormula(scale).join(' – ');

  for (const b of $('view').querySelectorAll('button')) {
    b.setAttribute('aria-checked', String(b.dataset.view === state.view));
  }
  $('labels-wrap').hidden = state.view === 'piano';
  $('keyboard').replaceChildren(
    state.view === 'piano' ? renderKeyboard(scale) : renderFretboard(scale, INSTRUMENTS[state.view], state.labels),
  );

  renderCircleBlock(scale);

  // 12-cell chromatic strip starting at the root
  const byChroma = new Map(scale.notes.map((n) => [n.chroma, n]));
  const cells = Array.from({ length: 12 }, (_, i) => {
    const c = (rootC + i) % 12;
    const n = byChroma.get(c);
    return h(
      'button',
      {
        class: `cell${n ? ' in' : ''}${i === 0 ? ' root' : ''}`,
        type: 'button',
        title: n ? `${prettyNote(n.note)} — degree ${prettyDegree(n.degree.label)}` : 'not in scale',
        onclick: () => playNote(60 + rootC + i),
      },
      h('span', { class: 'semi' }, String(i)),
      h('span', { class: 'name' }, prettyNote(n ? n.note : neutralName(c, preferFlats))),
      h('span', { class: 'deg' }, n ? prettyDegree(n.degree.label) : '·'),
    );
  });
  $('strip').replaceChildren(...cells);

  // diatonic chords
  const diatonic = diatonicChords(scale);
  const section = $('diatonic');
  section.hidden = !diatonic;
  if (diatonic) {
    const chordBtn = (c: Chord | null) =>
      c
        ? h('button', { type: 'button', class: 'chord-btn', onclick: () => playChord(chordMidis(c)) }, c.symbol)
        : h('span', { class: 'muted' }, '—');
    const table = h(
      'table',
      {},
      h('tr', {}, h('th', {}, ''), ...diatonic.map((d) => h('th', {}, d.numeral))),
      h('tr', {}, h('th', {}, 'Triad'), ...diatonic.map((d) => h('td', {}, chordBtn(d.triad)))),
      h('tr', {}, h('th', {}, '7th'), ...diatonic.map((d) => h('td', {}, chordBtn(d.seventh)))),
    );
    $('diatonic-table').replaceChildren(table);
  }
}

function renderCircleBlock(scale: Scale) {
  $('circle').replaceChildren(
    renderCircle(scale, (root, id) => {
      state.root = root;
      state.scale = id;
      renderVisualizer();
    }),
  );
  const parent = parentMajor(scale);
  const name = `${prettyNote(scale.root)} ${scale.def.name}`;
  const info: Node[] = [];
  if (parent) {
    const sig = signatureText(keySignature(parent));
    const rel = `${prettyNote(relativeMinor(parent))} minor`;
    info.push(
      h('p', {}, h('strong', {}, name), ` uses the notes of `, h('strong', {}, `${prettyNote(parent)} major`),
        ` / ${rel} — key signature ${sig}.`),
      h('p', { class: 'muted' }, 'Neighbouring keys differ by one note: clockwise adds a ♯ (or removes a ♭), counter-clockwise adds a ♭.'),
    );
  } else {
    info.push(
      h('p', {}, h('strong', {}, name), ' is not a diatonic mode, so it has no single key signature.'),
    );
  }
  info.push(
    h('p', { class: 'muted' }, 'Filled segments are the notes of the scale; the root is marked in red. Click a key to show it.'),
  );
  $('circle-info').replaceChildren(...info);
}

// ---------- suggestor ----------

function renderChordRows() {
  const rows = state.chords.map((c, i) => {
    const chord = buildChord(c.root, c.quality);
    const rootSel = h('select', { 'aria-label': `Chord ${i + 1} root` }, ...rootOptions(c.root));
    rootSel.addEventListener('change', () => {
      c.root = rootSel.value;
      renderSuggestor();
    });
    const qualSel = h(
      'select',
      { 'aria-label': `Chord ${i + 1} quality` },
      ...CHORD_QUALITIES.filter((q) => q.builder).map((q) =>
        h('option', { value: q.id, selected: q.id === c.quality }, q.label),
      ),
    );
    qualSel.addEventListener('change', () => {
      c.quality = qualSel.value;
      renderSuggestor();
    });
    return h(
      'li',
      { class: 'chord-row' },
      h('span', { class: 'chord-index' }, String(i + 1)),
      rootSel,
      qualSel,
      h('button', { type: 'button', class: 'chord-btn', onclick: () => playChord(chordMidis(chord)) }, chord.symbol),
      h('span', { class: 'chord-notes' }, chord.notes.map(prettyNote).join(' ')),
      h(
        'button',
        {
          type: 'button',
          class: 'icon',
          'aria-label': `Remove ${chord.symbol}`,
          onclick: () => {
            state.chords.splice(i, 1);
            renderSuggestor();
          },
        },
        '✕',
      ),
    );
  });
  $('chord-list').replaceChildren(...rows);
}

function loadScale(root: string, scaleId: string) {
  state.root = root;
  state.scale = scaleId;
  renderVisualizer();
  $('visualizer').scrollIntoView({ behavior: 'smooth' });
}

function renderGroup(g: MatchGroup, chords: Chord[]) {
  const matchRow = (m: MatchGroup['matches'][number]) =>
    h(
      'li',
      {},
      h(
        'button',
        {
          type: 'button',
          class: 'match',
          title: 'Show in visualizer',
          onclick: () => loadScale(m.scale.root, m.scale.def.id),
        },
        h('span', { class: 'match-name' }, `${prettyNote(m.scale.root)} ${m.scale.def.name}`),
        m.likely && h('span', { class: 'badge' }, 'likely key'),
        h(
          'span',
          { class: 'numerals' },
          ...m.numerals.map((n, i) => h('span', { class: 'numeral', title: chords[i].symbol }, n)),
        ),
      ),
    );
  const shown = 3;
  const head = g.matches.slice(0, shown).map(matchRow);
  const rest = g.matches.slice(shown);
  return h(
    'article',
    { class: 'group' },
    h(
      'header',
      {},
      h('h4', {}, `${g.title} collection`),
      g.missing.length > 0 &&
        h('span', { class: 'missing' }, `missing: ${g.missing.map(prettyNote).join(', ')}`),
    ),
    h('ul', { class: 'matches' }, ...head),
    rest.length > 0 &&
      h(
        'details',
        {},
        h('summary', {}, `${rest.length} more mode${rest.length > 1 ? 's' : ''}`),
        h('ul', { class: 'matches' }, ...rest.map(matchRow)),
      ),
  );
}

function renderSuggestor() {
  writeState();
  renderChordRows();
  const chords = state.chords.map((c) => buildChord(c.root, c.quality));
  const out = $('results');
  if (!chords.length) {
    out.replaceChildren(h('p', { class: 'muted' }, 'Add one or more chords to see which scales fit.'));
    return;
  }
  const { fits, close } = suggestScales(chords);
  out.replaceChildren(
    h('h3', {}, `Scales that fit (${fits.reduce((n, g) => n + g.matches.length, 0)})`),
    fits.length
      ? h('div', { class: 'groups' }, ...fits.map((g) => renderGroup(g, chords)))
      : h('p', { class: 'muted' }, 'No scale in the catalog contains all of these chords.'),
    close.length > 0
      ? h(
          'details',
          { class: 'close', open: fits.length === 0 },
          h('summary', {}, `Close matches — one note outside (${close.reduce((n, g) => n + g.matches.length, 0)})`),
          h('div', { class: 'groups' }, ...close.map((g) => renderGroup(g, chords))),
        )
      : '',
  );
}

function initSuggestor() {
  $('add-chord').addEventListener('click', () => {
    const last = state.chords.at(-1);
    state.chords.push({ root: last?.root ?? 'C', quality: 'maj' });
    renderSuggestor();
  });
  $('clear-chords').addEventListener('click', () => {
    state.chords = [];
    renderSuggestor();
  });
  $('play-progression').addEventListener('click', () => {
    state.chords.forEach((c, i) =>
      setTimeout(() => playChord(chordMidis(buildChord(c.root, c.quality))), i * 900),
    );
  });
}

initVisualizerControls();
initSuggestor();
renderVisualizer();
renderSuggestor();

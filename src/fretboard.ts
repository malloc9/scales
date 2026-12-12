import { playNote } from './audio';
import { prettyDegree, prettyNote, type Scale, type ScaleNote } from './theory';

const SVG = 'http://www.w3.org/2000/svg';

export interface Instrument {
  id: 'guitar' | 'bass';
  name: string;
  /** Open strings, lowest first, as [name, midi]. */
  strings: [string, number][];
}

export const INSTRUMENTS: Record<Instrument['id'], Instrument> = {
  guitar: {
    id: 'guitar',
    name: 'Guitar',
    strings: [['E', 40], ['A', 45], ['D', 50], ['G', 55], ['B', 59], ['E', 64]],
  },
  bass: {
    id: 'bass',
    name: 'Bass',
    strings: [['E', 28], ['A', 33], ['D', 38], ['G', 43]],
  },
};

export const FRETS = 15;
const MARKERS = [3, 5, 7, 9, 12, 15];

export interface FretCell {
  string: number; // 0 = lowest string
  fret: number;
  midi: number;
  note?: ScaleNote;
}

/** Every position on the neck (frets 0..FRETS), with the scale note it plays if any. */
export function fretCells(inst: Instrument, scale: Scale): FretCell[][] {
  const byChroma = new Map(scale.notes.map((n) => [n.chroma, n]));
  return inst.strings.map(([, open], s) =>
    Array.from({ length: FRETS + 1 }, (_, fret) => {
      const midi = open + fret;
      return { string: s, fret, midi, note: byChroma.get(midi % 12) };
    }),
  );
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

const NAME_W = 22; // column for string names
const OPEN_W = 40; // column for open strings, left of the nut
const FRET_W = 54;
const STRING_GAP = 30;
const PAD_Y = 18;
const NUMBERS_H = 22;

export type FretLabels = 'notes' | 'degrees';

/** Fretboard with the highest string on top (tab orientation). */
export function renderFretboard(scale: Scale, inst: Instrument, labels: FretLabels): SVGSVGElement {
  const n = inst.strings.length;
  const boardH = (n - 1) * STRING_GAP + PAD_Y * 2;
  const width = NAME_W + OPEN_W + FRETS * FRET_W + 4;
  const svg = el('svg', {
    viewBox: `0 0 ${width} ${boardH + NUMBERS_H}`,
    class: `fretboard ${inst.id}`,
    role: 'img',
    'aria-label': `${inst.name} fretboard showing ${scale.root} ${scale.def.name}`,
  });
  const y = (s: number) => PAD_Y + (n - 1 - s) * STRING_GAP;
  const fretX = (f: number) => NAME_W + OPEN_W + f * FRET_W; // x of the fret wire after fret f
  const cellX = (f: number) => (f === 0 ? NAME_W + OPEN_W / 2 : fretX(f) - FRET_W / 2);

  svg.append(el('rect', { x: fretX(0), y: 0, width: FRETS * FRET_W, height: boardH, class: 'board' }));

  // inlay markers
  for (const f of MARKERS) {
    const cx = cellX(f);
    const ys = f === 12 ? [y(n - 1) + STRING_GAP, y(0) - STRING_GAP] : [boardH / 2];
    for (const cy of ys) svg.append(el('circle', { cx, cy, r: 6, class: 'inlay' }));
  }

  // frets and nut
  for (let f = 0; f <= FRETS; f++) {
    svg.append(el('line', { x1: fretX(f), y1: 0, x2: fretX(f), y2: boardH, class: f === 0 ? 'nut' : 'fret' }));
    if (f > 0) {
      const num = el('text', { x: cellX(f), y: boardH + 16, class: `fret-num${MARKERS.includes(f) ? ' marked' : ''}` });
      num.textContent = String(f);
      svg.append(num);
    }
  }

  // strings (thicker towards the bass side)
  inst.strings.forEach(([name], s) => {
    svg.append(
      el('line', {
        x1: NAME_W + 4, y1: y(s), x2: width, y2: y(s), class: 'string',
        'stroke-width': 0.8 + (n - s) * 0.35,
      }),
    );
    const label = el('text', { x: 4, y: y(s) + 4, class: 'string-name' });
    label.textContent = name;
    svg.append(label);
  });

  const rootChroma = scale.notes[0].chroma;
  for (const row of fretCells(inst, scale)) {
    for (const cell of row) {
      const cx = cellX(cell.fret);
      const cy = y(cell.string);
      const isRoot = cell.note?.chroma === rootChroma;
      const g = el('g', {
        class: ['pos', cell.note ? 'in' : '', isRoot ? 'root' : ''].join(' '),
        tabindex: cell.note ? 0 : -1,
      });
      g.append(el('rect', {
        x: cx - (cell.fret === 0 ? OPEN_W : FRET_W) / 2,
        y: cy - STRING_GAP / 2, width: cell.fret === 0 ? OPEN_W : FRET_W, height: STRING_GAP, class: 'hit',
      }));
      if (cell.note) {
        g.append(el('circle', { cx, cy, r: 12, class: 'dot' }));
        const t = el('text', { x: cx, y: cy + 4, class: 'dot-label' });
        t.textContent = labels === 'degrees' ? prettyDegree(cell.note.degree.label) : prettyNote(cell.note.note);
        g.append(t);
        const title = el('title', {});
        title.textContent = `${prettyNote(cell.note.note)} (${prettyDegree(cell.note.degree.label)}), string ${n - cell.string}, fret ${cell.fret}`;
        g.append(title);
      }
      const play = () => playNote(cell.midi);
      g.addEventListener('pointerdown', play);
      g.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && play());
      svg.append(g);
    }
  }
  return svg;
}

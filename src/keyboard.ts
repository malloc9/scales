import { playNote } from './audio';
import { chroma, prettyDegree, prettyNote, type Scale } from './theory';

const SVG = 'http://www.w3.org/2000/svg';
const WHITE_CHROMAS = [0, 2, 4, 5, 7, 9, 11];
const HAS_BLACK_AFTER = new Set([0, 2, 5, 7, 9]);
const WHITE_W = 40;
const WHITE_H = 170;
const BLACK_W = 24;
const BLACK_H = 105;
const START_MIDI = 60; // C4
const WHITE_COUNT = 15; // C4..C6

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** Two-octave piano (C4–C6) with the scale's notes highlighted and labelled. */
export function renderKeyboard(scale: Scale): SVGSVGElement {
  const svg = el('svg', {
    viewBox: `0 0 ${WHITE_W * WHITE_COUNT} ${WHITE_H + 2}`,
    class: 'keyboard',
    role: 'img',
    'aria-label': `Piano keyboard showing ${scale.root} ${scale.def.name}`,
  });
  const rootChroma = chroma(scale.root);
  const byChroma = new Map(scale.notes.map((n) => [n.chroma, n]));

  const key = (midi: number, x: number, w: number, h: number, black: boolean) => {
    const c = midi % 12;
    const note = byChroma.get(c);
    const g = el('g', {
      class: ['key', black ? 'black' : 'white', note ? 'in' : '', c === rootChroma ? 'root' : ''].join(' '),
      tabindex: 0,
    });
    g.append(el('rect', { x, y: 0, width: w, height: h, rx: 4 }));
    if (note) {
      const cx = x + w / 2;
      const name = el('text', { x: cx, y: h - (black ? 26 : 30), class: 'name' });
      name.textContent = prettyNote(note.note);
      const deg = el('text', { x: cx, y: h - (black ? 10 : 12), class: 'deg' });
      deg.textContent = prettyDegree(note.degree.label);
      g.append(name, deg);
    }
    const play = () => playNote(midi);
    g.addEventListener('pointerdown', play);
    g.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && play());
    return g;
  };

  const blacks: SVGGElement[] = [];
  for (let i = 0; i < WHITE_COUNT; i++) {
    const octave = Math.floor(i / 7);
    const wc = WHITE_CHROMAS[i % 7];
    const midi = START_MIDI + octave * 12 + wc;
    svg.append(key(midi, i * WHITE_W, WHITE_W, WHITE_H, false));
    if (HAS_BLACK_AFTER.has(wc) && i < WHITE_COUNT - 1) {
      blacks.push(key(midi + 1, (i + 1) * WHITE_W - BLACK_W / 2, BLACK_W, BLACK_H, true));
    }
  }
  svg.append(...blacks); // drawn last so they sit on top
  return svg;
}

import { bestRootSpelling, buildScale, chroma, prettyNote, type Scale } from './theory';

const SVG = 'http://www.w3.org/2000/svg';

/** Pitch classes clockwise from C at the top. */
export const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
const MAJOR_LABELS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#/Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
const MINOR_LABELS = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m/Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'];

export interface KeySignature {
  sharps: number;
  flats: number;
}

/** Sharps/flats in the key signature of a major key. */
export function keySignature(majorRoot: string): KeySignature {
  let sharps = 0;
  let flats = 0;
  for (const n of buildScale(majorRoot, 'major').notes) {
    sharps += (n.note.match(/#/g) ?? []).length;
    flats += (n.note.match(/b/g) ?? []).length;
  }
  return { sharps, flats };
}

export function signatureText(sig: KeySignature): string {
  if (sig.sharps) return `${sig.sharps}♯`;
  if (sig.flats) return `${sig.flats}♭`;
  return 'no ♯/♭';
}

/** The major key whose notes a diatonic mode uses, spelled like the mode (D dorian → C). */
export function parentMajor(scale: Scale): string | null {
  if (scale.def.family !== 'diatonic') return null;
  const n = scale.notes.find((x) => buildScale(x.note, 'major').mask === scale.mask);
  return n?.note ?? null;
}

/** Relative minor of a major key, spelled from it (C → A, Db → Bb). */
export function relativeMinor(majorRoot: string): string {
  return buildScale(majorRoot, 'major').notes[5].note;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

const R_OUT = 150;
const R_MID = 106;
const R_IN = 66;

function polar(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
}

function sector(r1: number, r2: number, i: number): string {
  const a1 = i * 30 - 15;
  const a2 = i * 30 + 15;
  const [x1, y1] = polar(r2, a1);
  const [x2, y2] = polar(r2, a2);
  const [x3, y3] = polar(r1, a2);
  const [x4, y4] = polar(r1, a1);
  return `M${x1},${y1} A${r2},${r2} 0 0 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 0 0 ${x4},${y4} Z`;
}

const pretty = (label: string) => label.split('/').map(prettyNote).join('/');

/**
 * Circle of fifths. The outer ring (major keys) doubles as a pitch-class ring:
 * notes of the current scale are filled, the root is marked. For diatonic modes
 * the parent major key and its relative minor are outlined.
 */
export function renderCircle(scale: Scale, onPick: (root: string, scaleId: string) => void): SVGSVGElement {
  const svg = el('svg', {
    viewBox: `${-R_OUT - 4} ${-R_OUT - 4} ${2 * R_OUT + 8} ${2 * R_OUT + 8}`,
    class: 'circle',
    role: 'img',
    'aria-label': 'Circle of fifths',
  });
  const inScale = new Set(scale.notes.map((n) => n.chroma));
  const rootC = chroma(scale.root);
  const parent = parentMajor(scale);
  const parentC = parent ? chroma(parent) : -1;

  FIFTHS.forEach((c, i) => {
    const minorC = (c + 9) % 12;

    const outer = el('g', {
      class: ['seg', 'major', inScale.has(c) ? 'in' : '', c === rootC ? 'root' : '', c === parentC ? 'key' : ''].join(' '),
      tabindex: 0,
      role: 'button',
    });
    outer.append(el('path', { d: sector(R_MID, R_OUT, i) }));
    const [ox, oy] = polar((R_MID + R_OUT) / 2, i * 30);
    const ot = el('text', { x: ox, y: oy + 5, class: MAJOR_LABELS[i].includes('/') ? 'small' : '' });
    ot.textContent = pretty(MAJOR_LABELS[i]);
    const majorRoot = bestRootSpelling(c, 'major');
    const otitle = el('title', {});
    otitle.textContent = `Show ${prettyNote(majorRoot)} major`;
    outer.append(ot, otitle);

    const inner = el('g', {
      class: ['seg', 'minor', c === parentC ? 'key' : ''].join(' '),
      tabindex: 0,
      role: 'button',
    });
    inner.append(el('path', { d: sector(R_IN, R_MID, i) }));
    const [ix, iy] = polar((R_IN + R_MID) / 2, i * 30);
    const it = el('text', { x: ix, y: iy + 4, class: MINOR_LABELS[i].includes('/') ? 'small' : '' });
    it.textContent = pretty(MINOR_LABELS[i]);
    const minorRoot = bestRootSpelling(minorC, 'minor');
    const ititle = el('title', {});
    ititle.textContent = `Show ${prettyNote(minorRoot)} minor`;
    inner.append(it, ititle);

    const bind = (g: SVGGElement, root: string, id: string) => {
      g.addEventListener('click', () => onPick(root, id));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPick(root, id);
        }
      });
    };
    bind(outer, majorRoot, 'major');
    bind(inner, minorRoot, 'minor');
    svg.append(outer, inner);
  });

  // outlined segments last, so neighbours don't paint over the thick outline
  for (const k of svg.querySelectorAll('.seg.key')) svg.append(k);

  // centre: key signature of the parent key, or the root for other scales
  const center = el('g', { class: 'center' });
  const line = (text: string, yPos: number, cls: string) => {
    const t = el('text', { x: 0, y: yPos, class: cls });
    t.textContent = text;
    center.append(t);
  };
  if (parent) {
    line(`${prettyNote(parent)} / ${prettyNote(relativeMinor(parent))}m`, -4, 'big');
    line(signatureText(keySignature(parent)), 16, 'sub');
  } else {
    line(prettyNote(scale.root), 4, 'big');
    line('root', 20, 'sub');
  }
  svg.append(center);
  return svg;
}

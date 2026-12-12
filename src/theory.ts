/**
 * Music theory core. The UI talks only to this module; `tonal` is used here
 * for interval-correct note spelling and nowhere else.
 */
import { Note } from 'tonal';
import {
  CHORD_QUALITIES,
  FAMILIES,
  QUALITY_BY_ID,
  ROOTS,
  SCALES,
  SCALE_BY_ID,
  type ChordQuality,
  type ScaleDef,
} from './catalog';

// ---------- degrees & intervals ----------

const MAJOR_SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // degree 1..7
const PERFECT = new Set([1, 4, 5]);

export interface Degree {
  label: string; // e.g. "b3"
  number: number; // 1..7
  accidental: number; // -2..+2
  semitones: number; // 0..11
}

export function parseDegree(label: string): Degree {
  const m = /^(bb|b|##|#)?([1-7])$/.exec(label);
  if (!m) throw new Error(`Bad degree: ${label}`);
  const acc = m[1] ?? '';
  const accidental = acc === 'bb' ? -2 : acc === 'b' ? -1 : acc === '#' ? 1 : acc === '##' ? 2 : 0;
  const number = Number(m[2]);
  const semitones = (((MAJOR_SEMITONES[number - 1] + accidental) % 12) + 12) % 12;
  return { label, number, accidental, semitones };
}

/** Degree label -> tonal interval name ("b3" -> "3m", "#4" -> "4A"). */
export function degreeToInterval(label: string): string {
  const { number, accidental } = parseDegree(label);
  let quality: string;
  if (PERFECT.has(number)) {
    quality = { [-2]: 'dd', [-1]: 'd', 0: 'P', 1: 'A', 2: 'AA' }[accidental]!;
  } else {
    quality = { [-2]: 'd', [-1]: 'm', 0: 'M', 1: 'A', 2: 'AA' }[accidental]!;
  }
  return `${number}${quality}`;
}

/** Default degree label for a semitone distance, used when no scale spelling applies. */
const DEFAULT_DEGREE = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];

// ---------- notes ----------

export function chroma(note: string): number {
  const c = Note.chroma(note);
  if (c === undefined || Number.isNaN(c)) throw new Error(`Bad note: ${note}`);
  return c;
}

export function transpose(root: string, degree: string): string {
  return Note.transpose(root, degreeToInterval(degree));
}

/** "Bb" -> "B♭", "F##" -> "F𝄪". For display only. */
export function prettyNote(note: string): string {
  const letter = note[0];
  const acc = note.slice(1).replace(/##/g, '𝄪').replace(/bb/g, '𝄫').replace(/#/g, '♯').replace(/b/g, '♭');
  return letter + acc;
}

export function prettyDegree(label: string): string {
  return label.replace(/bb/g, '𝄫').replace(/#/g, '♯').replace(/b/g, '♭');
}

function accidentalWeight(note: string): number {
  return note.slice(1).length;
}

/** Neutral name for a pitch class when no scale spelling applies. */
export function neutralName(c: number, preferFlats: boolean): string {
  const sharps = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const flats = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  return (preferFlats ? flats : sharps)[c];
}

// ---------- scales ----------

export interface ScaleNote {
  note: string; // spelled, e.g. "Eb"
  degree: Degree;
  chroma: number;
}

export interface Scale {
  def: ScaleDef;
  root: string;
  notes: ScaleNote[];
  mask: number; // 12-bit pitch-class set
}

export function buildScale(root: string, scaleId: string): Scale {
  const def = SCALE_BY_ID[scaleId];
  if (!def) throw new Error(`Unknown scale: ${scaleId}`);
  const notes = def.degrees.map((d) => {
    const note = transpose(root, d);
    return { note, degree: parseDegree(d), chroma: chroma(note) };
  });
  const mask = notes.reduce((m, n) => m | (1 << n.chroma), 0);
  return { def, root, notes, mask };
}

/** Step pattern between consecutive notes, wrapping to the octave: "W W H W W W H". */
export function stepFormula(scale: Scale): string[] {
  const semis = scale.notes.map((n) => n.degree.semitones);
  semis.push(12);
  const names: Record<number, string> = { 1: 'H', 2: 'W', 3: 'W½', 4: '2W' };
  return semis.slice(1).map((v, i) => names[v - semis[i]] ?? `${v - semis[i]}`);
}

/** For a pitch class, pick the root spelling from ROOTS that spells the scale with fewest accidentals. */
export function bestRootSpelling(c: number, scaleId: string): string {
  let best = '';
  let bestScore = Infinity;
  for (const r of ROOTS) {
    if (chroma(r) !== c) continue;
    const score = buildScale(r, scaleId).notes.reduce((sum, n) => sum + accidentalWeight(n.note), 0);
    if (score < bestScore) {
      best = r;
      bestScore = score;
    }
  }
  return best;
}

// ---------- chords ----------

export interface Chord {
  root: string;
  quality: ChordQuality;
  notes: string[];
  chromas: number[];
  symbol: string; // "Am7"
}

export function buildChord(root: string, qualityId: string): Chord {
  const quality = QUALITY_BY_ID[qualityId];
  if (!quality) throw new Error(`Unknown chord quality: ${qualityId}`);
  const notes = quality.degrees.map((d) => transpose(root, d));
  return {
    root,
    quality,
    notes,
    chromas: notes.map(chroma),
    symbol: prettyNote(root) + quality.symbol,
  };
}

/** Find a chord quality by the semitone intervals above the root. */
export function qualityFromIntervals(semis: number[]): ChordQuality | undefined {
  const key = semis.join(',');
  return CHORD_QUALITIES.find(
    (q) =>
      q.degrees.length === semis.length + 1 &&
      q.degrees.slice(1).map((d) => parseDegree(d).semitones).join(',') === key,
  );
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/**
 * Roman numeral of a chord relative to a scale. The chord root's degree is
 * taken from the scale's own spelling when the root is in the scale, else
 * from its semitone distance to the tonic.
 */
export function romanNumeral(chord: Chord, scale: Scale): string {
  const rc = chroma(chord.root);
  const inScale = scale.notes.find((n) => n.chroma === rc);
  const degree = inScale
    ? inScale.degree
    : parseDegree(DEFAULT_DEGREE[(rc - chroma(scale.root) + 12) % 12]);
  const acc = degree.label.replace(/[1-7]/, '');
  let roman = ROMAN[degree.number - 1];
  if (chord.quality.lowercase) roman = roman.toLowerCase();
  return prettyDegree(acc) + roman + chord.quality.numeralSuffix;
}

export interface DiatonicChord {
  numeral: string;
  triad: Chord | null;
  seventh: Chord | null;
}

/** Chords built by stacking scale thirds on each degree. Only for 7-note scales. */
export function diatonicChords(scale: Scale): DiatonicChord[] | null {
  if (scale.notes.length !== 7) return null;
  const n = scale.notes;
  return n.map((root, i) => {
    const pick = (k: number) => n[(i + k) % 7];
    const interval = (k: number) => (pick(k).chroma - root.chroma + 12) % 12;
    const triadQ = qualityFromIntervals([interval(2), interval(4)]);
    const seventhQ = qualityFromIntervals([interval(2), interval(4), interval(6)]);
    const triad = triadQ ? buildChord(root.note, triadQ.id) : null;
    const seventh = seventhQ ? buildChord(root.note, seventhQ.id) : null;
    const numeral = triad ? romanNumeral(triad, scale) : prettyDegree(root.degree.label);
    return { numeral, triad, seventh };
  });
}

// ---------- suggestor ----------

export interface ScaleMatch {
  scale: Scale;
  numerals: string[]; // one per input chord
  likely: boolean; // tonic equals the first chord's root
}

export interface MatchGroup {
  mask: number;
  familyRank: number;
  title: string; // e.g. "C Major (Ionian) collection"
  matches: ScaleMatch[];
  missing: string[]; // chord notes outside the scale (close matches only)
}

export interface Suggestions {
  fits: MatchGroup[];
  close: MatchGroup[];
}

/**
 * Scales containing every note of every chord ("fits"), and scales missing
 * exactly one pitch class of the chords ("close"). Grouped by pitch-class set.
 */
export function suggestScales(chords: Chord[]): Suggestions {
  if (chords.length === 0) return { fits: [], close: [] };
  const chordMask = chords.flatMap((c) => c.chromas).reduce((m, c) => m | (1 << c), 0);
  const firstRoot = chroma(chords[0].root);

  const fits = new Map<number, MatchGroup>();
  const close = new Map<number, MatchGroup>();

  for (const def of SCALES) {
    for (let c = 0; c < 12; c++) {
      const scale = buildScale(bestRootSpelling(c, def.id), def.id);
      const outside = chordMask & ~scale.mask;
      const outsideCount = popcount(outside);
      if (outsideCount > 1) continue;
      const target = outsideCount === 0 ? fits : close;
      let group = target.get(scale.mask);
      if (!group) {
        group = {
          mask: scale.mask,
          familyRank: FAMILIES[def.family].rank,
          title: '',
          matches: [],
          missing: outsideCount ? missingNotes(chords, outside) : [],
        };
        target.set(scale.mask, group);
      }
      group.familyRank = Math.min(group.familyRank, FAMILIES[def.family].rank);
      group.matches.push({
        scale,
        numerals: chords.map((ch) => romanNumeral(ch, scale)),
        likely: c === firstRoot,
      });
    }
  }

  return { fits: finishGroups(fits), close: finishGroups(close) };
}

function finishGroups(groups: Map<number, MatchGroup>): MatchGroup[] {
  const list = [...groups.values()];
  for (const g of list) {
    // Insertion order is catalog order: the first entry names the collection.
    const first = g.matches[0].scale;
    g.title = `${prettyNote(first.root)} ${first.def.name}`;
    g.matches.sort((a, b) => Number(b.likely) - Number(a.likely));
  }
  return list.sort(
    (a, b) =>
      a.familyRank - b.familyRank ||
      Number(b.matches.some((m) => m.likely)) - Number(a.matches.some((m) => m.likely)),
  );
}

function missingNotes(chords: Chord[], outsideMask: number): string[] {
  const names = new Set<string>();
  for (const ch of chords) ch.notes.forEach((n, i) => outsideMask & (1 << ch.chromas[i]) && names.add(n));
  return [...names];
}

function popcount(x: number): number {
  let n = 0;
  for (; x; x &= x - 1) n++;
  return n;
}

export { ROOTS, SCALES, CHORD_QUALITIES };

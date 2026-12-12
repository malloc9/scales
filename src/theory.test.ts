import { describe, expect, it } from 'vitest';
import { SCALES } from './catalog';
import {
  bestRootSpelling,
  buildChord,
  buildScale,
  degreeToInterval,
  diatonicChords,
  romanNumeral,
  stepFormula,
  suggestScales,
} from './theory';

const names = (root: string, id: string) => buildScale(root, id).notes.map((n) => n.note);

describe('degrees', () => {
  it('maps degree labels to tonal intervals', () => {
    expect(degreeToInterval('1')).toBe('1P');
    expect(degreeToInterval('b3')).toBe('3m');
    expect(degreeToInterval('#4')).toBe('4A');
    expect(degreeToInterval('b5')).toBe('5d');
    expect(degreeToInterval('b4')).toBe('4d');
    expect(degreeToInterval('bb7')).toBe('7d');
  });
});

describe('scale spelling', () => {
  it('spells heptatonic scales with each letter once', () => {
    expect(names('F#', 'major')).toEqual(['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#']);
    expect(names('Gb', 'major')).toEqual(['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F']);
    expect(names('E', 'phrygian')).toEqual(['E', 'F', 'G', 'A', 'B', 'C', 'D']);
    expect(names('A', 'harmonic-minor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G#']);
    for (const def of SCALES.filter((d) => d.degrees.length === 7)) {
      const letters = names('D', def.id).map((n) => n[0]);
      expect(new Set(letters).size, def.id).toBe(7);
    }
  });

  it('spells non-heptatonic scales from their degrees', () => {
    expect(names('A', 'blues')).toEqual(['A', 'C', 'D', 'D#', 'E', 'G']);
    expect(names('C', 'diminished-hw')).toEqual(['C', 'Db', 'D#', 'E', 'F#', 'G', 'A', 'Bb']);
    expect(names('C', 'whole-tone')).toEqual(['C', 'D', 'E', 'F#', 'G#', 'Bb']);
  });

  it('all scales have unique pitch classes', () => {
    for (const def of SCALES) {
      const s = buildScale('C', def.id);
      expect(new Set(s.notes.map((n) => n.chroma)).size, def.id).toBe(def.degrees.length);
    }
  });

  it('gives step formula', () => {
    expect(stepFormula(buildScale('C', 'major')).join(' ')).toBe('W W H W W W H');
    expect(stepFormula(buildScale('C', 'harmonic-minor')).join(' ')).toBe('W H W W H W½ H');
  });

  it('picks root spelling with fewest accidentals', () => {
    expect(bestRootSpelling(3, 'major')).toBe('Eb');
    expect(bestRootSpelling(1, 'major')).toBe('Db');
    expect(bestRootSpelling(6, 'minor')).toBe('F#');
  });
});

describe('chords & numerals', () => {
  it('builds chords', () => {
    expect(buildChord('B', 'm7b5').notes).toEqual(['B', 'D', 'F', 'A']);
    expect(buildChord('Eb', 'dim7').notes).toEqual(['Eb', 'Gb', 'Bbb', 'Dbb']);
  });

  it('labels numerals by quality and degree', () => {
    const cMajor = buildScale('C', 'major');
    expect(romanNumeral(buildChord('G', '7'), cMajor)).toBe('V7');
    expect(romanNumeral(buildChord('B', 'm7b5'), cMajor)).toBe('viiø7');
    expect(romanNumeral(buildChord('D', 'm'), cMajor)).toBe('ii');
    const cMinor = buildScale('C', 'minor');
    expect(romanNumeral(buildChord('Ab', 'maj7'), cMinor)).toBe('♭VImaj7');
    expect(romanNumeral(buildChord('C', 'sus4'), cMinor)).toBe('Isus4');
    const aMinPent = buildScale('A', 'minor-pentatonic');
    expect(romanNumeral(buildChord('C', 'maj'), aMinPent)).toBe('♭III');
  });

  it('lists diatonic chords for heptatonic scales only', () => {
    const d = diatonicChords(buildScale('C', 'major'))!;
    expect(d.map((x) => x.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(d.map((x) => x.seventh?.symbol)).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7b5']);
    const hm = diatonicChords(buildScale('A', 'harmonic-minor'))!;
    expect(hm[0].seventh?.quality.id).toBe('mMaj7');
    expect(hm[2].numeral).toBe('♭III+');
    expect(diatonicChords(buildScale('C', 'major-pentatonic'))).toBeNull();
  });
});

describe('suggestor', () => {
  const prog = [buildChord('A', 'm'), buildChord('F', 'maj'), buildChord('C', 'maj'), buildChord('G', 'maj')];

  it('groups relative modes and marks likely key', () => {
    const { fits } = suggestScales(prog);
    const top = fits[0];
    expect(top.title).toBe('C Major (Ionian)');
    expect(top.matches).toHaveLength(7);
    expect(top.matches[0].likely).toBe(true);
    expect(top.matches[0].scale.def.id).toBe('minor');
    expect(top.matches[0].numerals).toEqual(['i', '♭VI', '♭III', '♭VII']);
    const ionian = top.matches.find((m) => m.scale.def.id === 'major')!;
    expect(ionian.numerals).toEqual(['vi', 'IV', 'I', 'V']);
  });

  it('every fit contains all chord tones', () => {
    const { fits } = suggestScales(prog);
    for (const g of fits) for (const m of g.matches) for (const ch of prog)
      for (const c of ch.chromas) expect(m.scale.mask & (1 << c)).toBeTruthy();
  });

  it('reports close matches with the missing note', () => {
    const { fits, close } = suggestScales([buildChord('A', 'm'), buildChord('E', '7')]);
    expect(fits.some((g) => g.title === 'A Harmonic Minor')).toBe(true);
    const cMaj = close.find((g) => g.title === 'C Major (Ionian)');
    expect(cMaj?.missing).toEqual(['G#']);
  });

  it('returns nothing for no chords', () => {
    expect(suggestScales([])).toEqual({ fits: [], close: [] });
  });
});

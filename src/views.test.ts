import { describe, expect, it } from 'vitest';
import { FIFTHS, keySignature, parentMajor, relativeMinor, signatureText } from './circle';
import { FRETS, INSTRUMENTS, fretCells } from './fretboard';
import { buildScale } from './theory';

describe('fretboard', () => {
  const cMajor = buildScale('C', 'major');

  it('covers every string and fret', () => {
    const cells = fretCells(INSTRUMENTS.guitar, cMajor);
    expect(cells).toHaveLength(6);
    expect(cells.every((row) => row.length === FRETS + 1)).toBe(true);
    expect(fretCells(INSTRUMENTS.bass, cMajor)).toHaveLength(4);
  });

  it('uses standard tuning and finds scale notes', () => {
    const [lowE, a] = fretCells(INSTRUMENTS.guitar, cMajor);
    expect(lowE[0].midi).toBe(40);
    expect(lowE[0].note?.note).toBe('E');
    expect(lowE[1].note?.note).toBe('F');
    expect(lowE[2].note).toBeUndefined(); // F#
    expect(a[3].note?.degree.label).toBe('1'); // C on the A string
  });

  it('spells notes like the scale', () => {
    const [lowE] = fretCells(INSTRUMENTS.guitar, buildScale('Gb', 'major'));
    expect(lowE[2].note?.note).toBe('Gb');
    expect(lowE[7].note?.note).toBe('Cb');
  });
});

describe('circle of fifths', () => {
  it('orders pitch classes by fifths', () => {
    expect(FIFTHS).toHaveLength(12);
    expect(new Set(FIFTHS).size).toBe(12);
    FIFTHS.forEach((c, i) => expect((c + 7) % 12).toBe(FIFTHS[(i + 1) % 12]));
  });

  it('counts key signatures', () => {
    expect(keySignature('C')).toEqual({ sharps: 0, flats: 0 });
    expect(keySignature('D')).toEqual({ sharps: 2, flats: 0 });
    expect(keySignature('F')).toEqual({ sharps: 0, flats: 1 });
    expect(keySignature('Db')).toEqual({ sharps: 0, flats: 5 });
    expect(signatureText(keySignature('A'))).toBe('3♯');
    expect(signatureText(keySignature('C'))).toBe('no ♯/♭');
  });

  it('finds the parent major of diatonic modes', () => {
    expect(parentMajor(buildScale('D', 'dorian'))).toBe('C');
    expect(parentMajor(buildScale('A', 'minor'))).toBe('C');
    expect(parentMajor(buildScale('F#', 'phrygian'))).toBe('D');
    expect(parentMajor(buildScale('D#', 'dorian'))).toBe('C#');
    expect(parentMajor(buildScale('A', 'harmonic-minor'))).toBeNull();
    expect(parentMajor(buildScale('A', 'minor-pentatonic'))).toBeNull();
  });

  it('spells the relative minor from the major key', () => {
    expect(relativeMinor('C')).toBe('A');
    expect(relativeMinor('Db')).toBe('Bb');
    expect(relativeMinor('F#')).toBe('D#');
  });
});

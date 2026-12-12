/**
 * Scale and chord definitions. Pure data: add a scale or chord quality here
 * and the rest of the app picks it up.
 *
 * Degrees use the "1 b2 #4 bb7" notation: a scale degree number with an
 * optional accidental relative to the major scale. Spelling of notes is
 * derived from these degrees, so they must be the musically correct ones.
 */

export type FamilyId = 'diatonic' | 'harmonic' | 'melodic' | 'symmetric' | 'pentatonic';

export interface Family {
  id: FamilyId;
  name: string;
  /** Lower = shown first in suggestor results. */
  rank: number;
}

export const FAMILIES: Record<FamilyId, Family> = {
  diatonic: { id: 'diatonic', name: 'Diatonic modes', rank: 0 },
  harmonic: { id: 'harmonic', name: 'Harmonic minor modes', rank: 1 },
  melodic: { id: 'melodic', name: 'Melodic minor modes', rank: 2 },
  symmetric: { id: 'symmetric', name: 'Symmetric', rank: 3 },
  pentatonic: { id: 'pentatonic', name: 'Pentatonic & blues', rank: 4 },
};

export interface ScaleDef {
  id: string;
  name: string;
  family: FamilyId;
  degrees: string[];
}

const s = (id: string, name: string, family: FamilyId, degrees: string): ScaleDef => ({
  id,
  name,
  family,
  degrees: degrees.split(' '),
});

export const SCALES: ScaleDef[] = [
  s('major', 'Major (Ionian)', 'diatonic', '1 2 3 4 5 6 7'),
  s('dorian', 'Dorian', 'diatonic', '1 2 b3 4 5 6 b7'),
  s('phrygian', 'Phrygian', 'diatonic', '1 b2 b3 4 5 b6 b7'),
  s('lydian', 'Lydian', 'diatonic', '1 2 3 #4 5 6 7'),
  s('mixolydian', 'Mixolydian', 'diatonic', '1 2 3 4 5 6 b7'),
  s('minor', 'Natural Minor (Aeolian)', 'diatonic', '1 2 b3 4 5 b6 b7'),
  s('locrian', 'Locrian', 'diatonic', '1 b2 b3 4 b5 b6 b7'),

  s('harmonic-minor', 'Harmonic Minor', 'harmonic', '1 2 b3 4 5 b6 7'),
  s('locrian-nat6', 'Locrian ♮6', 'harmonic', '1 b2 b3 4 b5 6 b7'),
  s('ionian-sharp5', 'Ionian ♯5', 'harmonic', '1 2 3 4 #5 6 7'),
  s('dorian-sharp4', 'Dorian ♯4', 'harmonic', '1 2 b3 #4 5 6 b7'),
  s('phrygian-dominant', 'Phrygian Dominant', 'harmonic', '1 b2 3 4 5 b6 b7'),
  s('lydian-sharp2', 'Lydian ♯2', 'harmonic', '1 #2 3 #4 5 6 7'),
  s('ultralocrian', 'Ultralocrian', 'harmonic', '1 b2 b3 b4 b5 b6 bb7'),

  s('melodic-minor', 'Melodic Minor', 'melodic', '1 2 b3 4 5 6 7'),
  s('dorian-flat2', 'Dorian ♭2', 'melodic', '1 b2 b3 4 5 6 b7'),
  s('lydian-augmented', 'Lydian Augmented', 'melodic', '1 2 3 #4 #5 6 7'),
  s('lydian-dominant', 'Lydian Dominant', 'melodic', '1 2 3 #4 5 6 b7'),
  s('mixolydian-flat6', 'Mixolydian ♭6', 'melodic', '1 2 3 4 5 b6 b7'),
  s('locrian-nat2', 'Locrian ♮2', 'melodic', '1 2 b3 4 b5 b6 b7'),
  s('altered', 'Altered (Super Locrian)', 'melodic', '1 b2 b3 b4 b5 b6 b7'),

  s('whole-tone', 'Whole Tone', 'symmetric', '1 2 3 #4 #5 b7'),
  s('diminished-hw', 'Diminished (half-whole)', 'symmetric', '1 b2 #2 3 #4 5 6 b7'),
  s('diminished-wh', 'Diminished (whole-half)', 'symmetric', '1 2 b3 4 b5 b6 6 7'),

  s('major-pentatonic', 'Major Pentatonic', 'pentatonic', '1 2 3 5 6'),
  s('minor-pentatonic', 'Minor Pentatonic', 'pentatonic', '1 b3 4 5 b7'),
  s('blues', 'Blues (minor)', 'pentatonic', '1 b3 4 #4 5 b7'),
  s('major-blues', 'Blues (major)', 'pentatonic', '1 2 b3 3 5 6'),
];

export const SCALE_BY_ID: Record<string, ScaleDef> = Object.fromEntries(SCALES.map((x) => [x.id, x]));

export interface ChordQuality {
  id: string;
  /** Label in the chord builder dropdown. */
  label: string;
  /** Suffix after the root in a chord symbol, e.g. "m7" in "Am7". */
  symbol: string;
  degrees: string[];
  /** Roman numeral is lowercase for minor/diminished-type chords. */
  lowercase: boolean;
  /** Suffix after the roman numeral, e.g. "ø7" in "viiø7". */
  numeralSuffix: string;
  /** Offered in the chord builder. */
  builder: boolean;
}

const q = (
  id: string,
  label: string,
  symbol: string,
  degrees: string,
  lowercase: boolean,
  numeralSuffix: string,
  builder = true,
): ChordQuality => ({ id, label, symbol, degrees: degrees.split(' '), lowercase, numeralSuffix, builder });

export const CHORD_QUALITIES: ChordQuality[] = [
  q('maj', 'major', '', '1 3 5', false, ''),
  q('m', 'minor', 'm', '1 b3 5', true, ''),
  q('dim', 'diminished', 'dim', '1 b3 b5', true, '°'),
  q('aug', 'augmented', 'aug', '1 3 #5', false, '+'),
  q('7', 'dominant 7', '7', '1 3 5 b7', false, '7'),
  q('maj7', 'major 7', 'maj7', '1 3 5 7', false, 'maj7'),
  q('m7', 'minor 7', 'm7', '1 b3 5 b7', true, '7'),
  q('m7b5', 'half-diminished (m7♭5)', 'm7b5', '1 b3 b5 b7', true, 'ø7'),
  q('dim7', 'diminished 7', 'dim7', '1 b3 b5 bb7', true, '°7'),
  q('sus2', 'sus2', 'sus2', '1 2 5', false, 'sus2'),
  q('sus4', 'sus4', 'sus4', '1 4 5', false, 'sus4'),
  // Only produced when stacking thirds in the visualizer.
  q('mMaj7', 'minor-major 7', 'm(maj7)', '1 b3 5 7', true, '(maj7)', false),
  q('augMaj7', 'augmented major 7', 'maj7#5', '1 3 #5 7', false, '+maj7', false),
  q('aug7', 'augmented 7', '7#5', '1 3 #5 b7', false, '+7', false),
];

export const QUALITY_BY_ID: Record<string, ChordQuality> = Object.fromEntries(
  CHORD_QUALITIES.map((x) => [x.id, x]),
);

/** Roots offered in pickers: naturals plus the five common sharps and flats. */
export const ROOTS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];

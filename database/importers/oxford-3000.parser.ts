export const OXFORD_3000_SOURCE_NAME = 'Oxford 3000';
export const OXFORD_3000_SOURCE_REFERENCE =
  'https://www.oxfordlearnersdictionaries.com/us/external/pdf/wordlists/oxford-3000-5000/The_Oxford_3000_by_CEFR_level.pdf';
export const OXFORD_5000_SOURCE_NAME = 'Oxford 5000 additional';
export const OXFORD_5000_SOURCE_REFERENCE =
  'https://www.oxfordlearnersdictionaries.com/external/pdf/wordlists/oxford-3000-5000/The_Oxford_5000_by_CEFR_level.pdf';

export type OxfordCefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export interface OxfordWordEntry {
  word: string;
  lemma: string;
  partOfSpeech: string;
  senseLabel: string;
  cefrLevel: OxfordCefrLevel;
}

const CEFR_LEVELS = new Set<OxfordCefrLevel>(['A1', 'A2', 'B1', 'B2', 'C1']);
const PART_OF_SPEECH_MARKER =
  /(?:indefinite article|definite article|infinitive marker|modal v\.|auxiliary v\.|n\.|v\.|adj\.|adv\.|prep\.|pron\.|det\.|conj\.|exclam\.|number)/;

const PART_OF_SPEECH_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/indefinite article/g, 'indefinite_article'],
  [/definite article/g, 'definite_article'],
  [/infinitive marker/g, 'infinitive_marker'],
  [/modal v\./g, 'modal_verb'],
  [/auxiliary v\./g, 'auxiliary_verb'],
  [/\bn\./g, 'noun'],
  [/\bv\./g, 'verb'],
  [/\badj\./g, 'adjective'],
  [/\badv\./g, 'adverb'],
  [/\bprep\./g, 'preposition'],
  [/\bpron\./g, 'pronoun'],
  [/\bdet\./g, 'determiner'],
  [/\bconj\./g, 'conjunction'],
  [/\bexclam\./g, 'exclamation'],
  [/\bnumber\b/g, 'number'],
];

function normalizeLine(line: string): string {
  return line
    .replace(/^\uFEFF/u, '')
    .normalize('NFC')
    .replace(/© Oxford University Press.*$/u, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isIgnoredLine(line: string): boolean {
  return (
    line.length === 0 ||
    line.startsWith('The Oxford 3000') ||
    line.startsWith('The Oxford 5000') ||
    /^-- \d+ of \d+ --$/.test(line)
  );
}

function partOfSpeechStart(line: string): number {
  const match = line.match(
    new RegExp(`\\s(?=${PART_OF_SPEECH_MARKER.source})`),
  );
  return match?.index ?? -1;
}

function parsePartsOfSpeech(value: string): string[] {
  let remaining = value;
  const parts: string[] = [];

  for (const [pattern, normalized] of PART_OF_SPEECH_MAP) {
    if (pattern.test(remaining)) {
      parts.push(normalized);
      remaining = remaining.replace(pattern, ' ');
    }
    pattern.lastIndex = 0;
  }

  const unsupported = remaining.replace(/[\s,./]+/g, '');
  if (unsupported.length > 0 || parts.length === 0) {
    throw new Error(`Unsupported part-of-speech expression: "${value}"`);
  }

  return [...new Set(parts)];
}

function parseHeadword(value: string): {
  headwords: string[];
  senseLabel: string;
} {
  const match = value.match(/^(.*?)(\d+)?(?:\s+\(([^)]+)\))?$/);
  if (!match) {
    throw new Error(`Unsupported headword expression: "${value}"`);
  }

  const headword = match[1].trim();
  const homographNumber = match[2];
  const qualifier = match[3]?.trim();

  return {
    headwords: headword.split(/,\s+/).map((item) => item.trim()),
    senseLabel:
      qualifier ?? (homographNumber ? `homograph ${homographNumber}` : ''),
  };
}

function parseEntryLine(
  line: string,
  cefrLevel: OxfordCefrLevel,
): OxfordWordEntry[] {
  const markerStart = partOfSpeechStart(line);
  if (markerStart <= 0) {
    throw new Error(
      `Could not separate headword and part of speech: "${line}"`,
    );
  }

  const { headwords, senseLabel } = parseHeadword(line.slice(0, markerStart));
  const partsOfSpeech = parsePartsOfSpeech(line.slice(markerStart).trim());

  return headwords.flatMap((word) =>
    partsOfSpeech.map((partOfSpeech) => ({
      word,
      lemma: word,
      partOfSpeech,
      senseLabel,
      cefrLevel,
    })),
  );
}

export function parseOxfordWordListText(text: string): OxfordWordEntry[] {
  const entries: OxfordWordEntry[] = [];
  let cefrLevel: OxfordCefrLevel | null = null;
  let pendingEntry = '';

  const flushPendingEntry = (): void => {
    if (!pendingEntry || !cefrLevel) return;
    entries.push(...parseEntryLine(pendingEntry, cefrLevel));
    pendingEntry = '';
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = normalizeLine(rawLine);
    if (isIgnoredLine(line)) continue;

    if (CEFR_LEVELS.has(line as OxfordCefrLevel)) {
      flushPendingEntry();
      cefrLevel = line as OxfordCefrLevel;
      continue;
    }

    if (!cefrLevel) continue;

    if (partOfSpeechStart(line) > 0) {
      flushPendingEntry();
      pendingEntry = line;
    } else if (pendingEntry) {
      pendingEntry = `${pendingEntry} ${line}`;
    }
  }

  flushPendingEntry();

  const uniqueEntries = new Map<string, OxfordWordEntry>();
  for (const entry of entries) {
    const key = [
      entry.word.toLocaleLowerCase('en'),
      entry.partOfSpeech,
      entry.senseLabel.toLocaleLowerCase('en'),
    ].join('|');

    const existing = uniqueEntries.get(key);
    if (existing && existing.cefrLevel !== entry.cefrLevel) {
      throw new Error(
        `Conflicting CEFR levels for ${entry.word} (${entry.partOfSpeech}, ${entry.senseLabel || 'no sense label'}): ${existing.cefrLevel} and ${entry.cefrLevel}`,
      );
    }
    uniqueEntries.set(key, entry);
  }

  return [...uniqueEntries.values()];
}

export function parseOxford3000Text(text: string): OxfordWordEntry[] {
  return parseOxfordWordListText(text);
}

export function parseOxford5000Text(text: string): OxfordWordEntry[] {
  return parseOxfordWordListText(text);
}

export function summarizeOxfordEntries(
  entries: OxfordWordEntry[],
): Record<OxfordCefrLevel, number> {
  return entries.reduce<Record<OxfordCefrLevel, number>>(
    (summary, entry) => {
      summary[entry.cefrLevel] += 1;
      return summary;
    },
    { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0 },
  );
}

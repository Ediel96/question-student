import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseOxford3000Text,
  parseOxford5000Text,
  summarizeOxfordEntries,
} from './oxford-3000.parser.ts';

test('parses aliases, multiple parts of speech, senses, and wrapped lines', () => {
  const entries = parseOxford3000Text(`
    The Oxford 3000™ by CEFR level
    A1
    a, an indefinite article
    answer n., v.
    bank (money) n.
    light (from the sun/a lamp) n.,
    adj.
    -- 1 of 12 --
    A2
    bank (river) n.
  `);

  assert.deepEqual(entries, [
    {
      word: 'a',
      lemma: 'a',
      partOfSpeech: 'indefinite_article',
      senseLabel: '',
      cefrLevel: 'A1',
    },
    {
      word: 'an',
      lemma: 'an',
      partOfSpeech: 'indefinite_article',
      senseLabel: '',
      cefrLevel: 'A1',
    },
    {
      word: 'answer',
      lemma: 'answer',
      partOfSpeech: 'noun',
      senseLabel: '',
      cefrLevel: 'A1',
    },
    {
      word: 'answer',
      lemma: 'answer',
      partOfSpeech: 'verb',
      senseLabel: '',
      cefrLevel: 'A1',
    },
    {
      word: 'bank',
      lemma: 'bank',
      partOfSpeech: 'noun',
      senseLabel: 'money',
      cefrLevel: 'A1',
    },
    {
      word: 'light',
      lemma: 'light',
      partOfSpeech: 'noun',
      senseLabel: 'from the sun/a lamp',
      cefrLevel: 'A1',
    },
    {
      word: 'light',
      lemma: 'light',
      partOfSpeech: 'adjective',
      senseLabel: 'from the sun/a lamp',
      cefrLevel: 'A1',
    },
    {
      word: 'bank',
      lemma: 'bank',
      partOfSpeech: 'noun',
      senseLabel: 'river',
      cefrLevel: 'A2',
    },
  ]);
});

test('preserves homograph identifiers when the PDF has no sense qualifier', () => {
  const entries = parseOxford3000Text(`
    A1
    close1 v.
    A2
    close2 adj.
  `);

  assert.equal(entries[0].senseLabel, 'homograph 1');
  assert.equal(entries[1].senseLabel, 'homograph 2');
});

test('normalizes BOM and decomposed Unicode characters', () => {
  const entries = parseOxford3000Text('\uFEFFA1\ncafe\u0301 n.');

  assert.equal(entries[0].word, 'café');
  assert.equal(entries[0].lemma, 'café');
});

test('summarizes expanded database rows by CEFR level', () => {
  const entries = parseOxford3000Text(`
    A1
    answer n., v.
    A2
    ability n.
    B1
    academic adj.
    B2
    abandon v.
  `);

  assert.deepEqual(summarizeOxfordEntries(entries), {
    A1: 2,
    A2: 1,
    B1: 1,
    B2: 1,
    C1: 0,
  });
});

test('parses the Oxford 5000 B2 and C1 sections and strips inline footers', () => {
  const entries = parseOxford5000Text(`
    © Oxford University Press 1 / 8
    The Oxford 5000™ by CEFR level
    The Oxford 5000 is an expanded core word list for advanced learners.
    B2
    absorb v.
    extensively adv.© Oxford University Press The Oxford 5000™ by CEFR level 2 / 8
    C1
    abuse n., v.
    counter (argue against) v.
  `);

  assert.deepEqual(summarizeOxfordEntries(entries), {
    A1: 0,
    A2: 0,
    B1: 0,
    B2: 2,
    C1: 3,
  });
  assert.deepEqual(entries.at(-1), {
    word: 'counter',
    lemma: 'counter',
    partOfSpeech: 'verb',
    senseLabel: 'argue against',
    cefrLevel: 'C1',
  });
});

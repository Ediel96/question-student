import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PDFParse } from 'pdf-parse';
import { PrismaClient } from './generated/client/client.ts';
import {
  OXFORD_5000_SOURCE_NAME,
  OXFORD_5000_SOURCE_REFERENCE,
  parseOxford5000Text,
  summarizeOxfordEntries,
} from './importers/oxford-3000.parser.ts';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable "${name}".`);
  }
  return value;
}

function readPdfPath(): string {
  const value = process.argv
    .slice(2)
    .find((argument) => !argument.startsWith('--'));
  if (!value) {
    throw new Error(
      'Provide the PDF path: npm run db:import:oxford5000 -- "/path/to/file.pdf" [--dry-run]',
    );
  }
  return resolve(value);
}

async function extractText(pdfPath: string): Promise<string> {
  const parser = new PDFParse({ data: await readFile(pdfPath) });
  try {
    return (await parser.getText()).text;
  } finally {
    await parser.destroy();
  }
}

async function main(): Promise<void> {
  const pdfPath = readPdfPath();
  const entries = parseOxford5000Text(await extractText(pdfPath));
  const summary = summarizeOxfordEntries(entries);

  console.log(`Parsed ${entries.length} database rows from ${pdfPath}.`);
  console.table(summary);

  if (entries.length < 2000) {
    throw new Error(
      `Expected at least 2,000 expanded rows, but parsed ${entries.length}. Import cancelled.`,
    );
  }

  const unexpectedLevel = entries.find(
    (entry) => entry.cefrLevel !== 'B2' && entry.cefrLevel !== 'C1',
  );
  if (unexpectedLevel) {
    throw new Error(
      `Expected only B2 and C1 entries, but found ${unexpectedLevel.cefrLevel}. Import cancelled.`,
    );
  }

  if (process.argv.includes('--dry-run')) {
    console.log('Dry run complete. No database records were changed.');
    return;
  }

  const adapter = new PrismaMariaDb({
    host: process.env['DATABASE_HOST'] ?? 'localhost',
    port: Number(process.env['DATABASE_PORT'] ?? 3306),
    user: requireEnv('DATABASE_USER'),
    password: requireEnv('DATABASE_PASSWORD'),
    database: requireEnv('DATABASE_NAME'),
    connectionLimit: 5,
  });
  const prisma = new PrismaClient({ adapter });

  try {
    const english = await prisma.language.findUniqueOrThrow({
      where: { languageCode: 'en' },
    });
    const before = await prisma.word.count({
      where: { languageId: english.id },
    });

    const result = await prisma.word.createMany({
      data: entries.map((entry) => ({
        languageId: english.id,
        word: entry.word,
        lemma: entry.lemma,
        partOfSpeech: entry.partOfSpeech,
        senseLabel: entry.senseLabel,
        cefrLevel: entry.cefrLevel,
        sourceName: OXFORD_5000_SOURCE_NAME,
        sourceReference: OXFORD_5000_SOURCE_REFERENCE,
      })),
      skipDuplicates: true,
    });

    const after = await prisma.word.count({
      where: { languageId: english.id },
    });
    const importedFilter = {
      languageId: english.id,
      sourceName: OXFORD_5000_SOURCE_NAME,
    };
    const [
      missingPronunciation,
      missingDefinition,
      missingTranslation,
      missingExample,
    ] = await Promise.all([
      prisma.word.count({
        where: { ...importedFilter, pronunciation: null },
      }),
      prisma.word.count({
        where: { ...importedFilter, definitionInTargetLanguage: null },
      }),
      prisma.word.count({
        where: { ...importedFilter, translations: { none: {} } },
      }),
      prisma.word.count({
        where: { ...importedFilter, examples: { none: {} } },
      }),
    ]);

    console.log(
      `Import complete: ${result.count} created, ${entries.length - result.count} already present, ${after} total English word records (previously ${before}).`,
    );
    console.log(
      'Fields requiring a separate licensed or open dictionary source:',
    );
    console.table({
      pronunciation: missingPronunciation,
      definition: missingDefinition,
      translation: missingTranslation,
      example: missingExample,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

#!/usr/bin/env bun
import { initState } from './state.ts';
import { runAgent } from './agent.ts';
import { resolve } from 'node:path';

function parseArgs(argv: string[]): { brief: string; output: string } {
  const args = argv.slice(2);
  let output = 'book.epub';
  const briefParts: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--output' || a === '-o') {
      const next = args[i + 1];
      if (!next) {
        console.error('Error: --output requires a path');
        process.exit(1);
      }
      output = next;
      i++;
    } else if (a === '--help' || a === '-h') {
      printHelp();
      process.exit(0);
    } else {
      briefParts.push(a);
    }
  }

  return { brief: briefParts.join(' '), output };
}

function printHelp(): void {
  console.log(`Lekto book generator — write EPUBs from a prompt using Claude.

Usage:
  bun run src/index.ts [options] <brief>
  bun run src/index.ts --output mybook.epub "A pocket reference for Python regex"

Options:
  -o, --output <path>   Output EPUB path (default: book.epub)
  -h, --help            Show this help

The brief is your one-line description of the book. The agent will ask
clarifying questions, propose a TOC, let you refine it, and then generate.

Requires ANTHROPIC_API_KEY in the environment.
`);
}

async function main(): Promise<void> {
  const { brief, output } = parseArgs(process.argv);

  if (!brief) {
    printHelp();
    process.exit(1);
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Error: ANTHROPIC_API_KEY is not set.');
    process.exit(1);
  }

  const outputPath = resolve(process.cwd(), output);
  initState(brief, outputPath);

  console.log(`Brief: ${brief}`);
  console.log(`Output: ${outputPath}\n`);

  await runAgent({ brief, outputPath });
}

main().catch((err) => {
  console.error('\nError:', err instanceof Error ? err.message : err);
  process.exit(1);
});

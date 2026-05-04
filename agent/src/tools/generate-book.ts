import Anthropic from '@anthropic-ai/sdk';
import type { Chapter, Toc, GeneratedChapter } from '../types.ts';
import { getState, updateState } from '../state.ts';
import { getStylePrompt } from '../styles.ts';
import { writeEpub } from '../epub.ts';
import { renderToc } from './render.ts';
import type { AgentTool } from './types.ts';

const MODEL = 'claude-opus-4-7';

function chapterSystemPrompt(toc: Toc, styleId?: string): string {
  return [
    `You are writing one chapter of the book "${toc.title}" by ${toc.author}.`,
    `Book description: ${toc.description}`,
    getStylePrompt(styleId),
    'Output well-formed XHTML 1.1 fragment content suitable for inclusion inside an EPUB <body>. Do NOT include <html>, <head>, <body>, <!DOCTYPE>, or XML declaration tags — only the inner content. Start with an <h1> for the chapter title. Use <h2> for sections, <p> for paragraphs, <pre><code> for code blocks (escape & < > inside code). Self-close void elements (<br/>, <hr/>). Do not include backticks or markdown — XHTML only.',
    'For code blocks: write working, idiomatic code. For technical claims: be accurate; if uncertain, soften the claim rather than invent specifics.',
    `\nFull table of contents (for cross-reference context):\n${renderToc(toc)}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

function chapterUserPrompt(chapter: Chapter, index: number, total: number): string {
  const sections = chapter.sections
    .map((s, i) => `${index + 1}.${i + 1} ${s.title} — ${s.description}`)
    .join('\n');
  return `Write chapter ${index + 1} of ${total}: "${chapter.title}".

Chapter description: ${chapter.description}

Sections to cover (use these as <h2> subheadings, in order):
${sections}

Return only the XHTML fragment — start with <h1>${chapter.title}</h1>.`;
}

async function generateChapter(
  client: Anthropic,
  toc: Toc,
  chapter: Chapter,
  index: number,
  styleId: string | undefined,
): Promise<GeneratedChapter> {
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    thinking: { type: 'adaptive' },
    system: chapterSystemPrompt(toc, styleId),
    messages: [
      {
        role: 'user',
        content: chapterUserPrompt(chapter, index, toc.chapters.length),
      },
    ],
  });

  const message = await stream.finalMessage();
  const html = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n');

  return {
    title: chapter.title,
    description: chapter.description,
    html,
  };
}

type Input = { confirm: true };

export const generateBookTool = (client: Anthropic): AgentTool<Input> => ({
  name: 'generate_book',
  description:
    'Generate every chapter according to the locked TOC and assemble the EPUB at the configured output path. Long-running — chapters are generated sequentially. Only call after the user has approved the TOC.',
  input_schema: {
    type: 'object',
    properties: {
      confirm: {
        type: 'boolean',
        description: 'Set to true to confirm the user has approved the TOC.',
      },
    },
    required: ['confirm'],
  },
  run: async () => {
    const state = getState();
    if (!state.toc) {
      return 'No TOC exists yet — generate one first.';
    }
    const toc = state.toc;
    const generated: GeneratedChapter[] = [];

    for (let i = 0; i < toc.chapters.length; i++) {
      const ch = toc.chapters[i];
      process.stderr.write(
        `\n[generating ${i + 1}/${toc.chapters.length}] ${ch.title}…`,
      );
      const result = await generateChapter(client, toc, ch, i, state.styleId);
      generated.push(result);
      process.stderr.write(' done.');
    }
    process.stderr.write('\n');

    updateState({ generated });

    await writeEpub(toc, generated, state.outputPath);

    return `Wrote ${generated.length} chapters to ${state.outputPath}. Total approximate size: ${generated.reduce((n, c) => n + c.html.length, 0).toLocaleString()} chars of XHTML.`;
  },
});

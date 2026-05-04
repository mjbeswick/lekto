import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { TocSchema, BookFormat } from '../types.ts';
import { getStylePrompt, STYLES } from '../styles.ts';
import { getState, updateState } from '../state.ts';
import { renderToc } from './render.ts';
import type { AgentTool } from './types.ts';

const MODEL = 'claude-opus-4-7';

type Input = {
  style?: string;
  format?: BookFormat;
  additional_guidance?: string;
};

export const generateTocTool = (client: Anthropic): AgentTool<Input> => ({
  name: 'generate_toc',
  description:
    'Generate an initial table of contents for the book based on the book prompt. Run this once at the start of every project, after the user has confirmed the style and format. Stores the TOC on the book project; subsequent calls overwrite it.',
  input_schema: {
    type: 'object',
    properties: {
      style: {
        type: 'string',
        enum: Object.keys(STYLES),
        description: 'Optional style preset id.',
      },
      format: {
        type: 'string',
        enum: ['narrative', 'textbook', 'cookbook', 'pocket_reference', 'cheat_sheet'],
        description:
          'Book format. "pocket_reference" and "cheat_sheet" produce flat entry lists.',
      },
      additional_guidance: {
        type: 'string',
        description: 'Any extra instructions to bias the TOC.',
      },
    },
  },
  run: async ({ style, format, additional_guidance }) => {
    const state = getState();
    const styleId = style ?? state.styleId;
    const fmt = format ?? state.format ?? 'textbook';
    const stylePrompt = getStylePrompt(styleId);

    const isReference = fmt === 'pocket_reference' || fmt === 'cheat_sheet';

    const system = [
      'You are a book outline architect. Given a brief, design a focused, well-paced table of contents.',
      stylePrompt,
      isReference
        ? 'Format: REFERENCE. Generate ONE chapter (or a few thematically grouped chapters) where each "section" is a single self-contained reference entry. Section titles are entry names; section descriptions are one-line summaries. Aim for breadth — many entries, each terse.'
        : 'Format: LONG-FORM. 6-15 chapters, each with 3-7 sections. Avoid filler chapters. Each section description should be specific enough to brief a chapter writer.',
      additional_guidance ?? '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const userPrompt = `Brief:\n${state.prompt}`;

    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      system,
      messages: [{ role: 'user', content: userPrompt }],
      output_config: { format: zodOutputFormat(TocSchema) },
    });

    const toc = response.parsed_output;
    if (!toc) {
      return 'Failed to parse a TOC from the model response. Try again.';
    }

    updateState({ toc, styleId, format: fmt });
    return `Generated TOC:\n\n${renderToc(toc)}\n\nShow this to the user and ask if they want to refine it before generating the book.`;
  },
});

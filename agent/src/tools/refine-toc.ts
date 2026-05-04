import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { TocSchema } from '../types.ts';
import { getState, updateState } from '../state.ts';
import { renderToc } from './render.ts';
import { getStylePrompt } from '../styles.ts';
import type { AgentTool } from './types.ts';

const MODEL = 'claude-opus-4-7';

type Input = { refinement: string };

export const refineTocTool = (client: Anthropic): AgentTool<Input> => ({
  name: 'refine_toc',
  description:
    'Refine the existing table of contents based on user feedback. Use this when the user wants changes ("make it more beginner-friendly", "add a chapter on testing", "merge chapters 3 and 4", "drop the section on X"). Overwrites the stored TOC. Requires a TOC to already exist.',
  input_schema: {
    type: 'object',
    properties: {
      refinement: {
        type: 'string',
        description: "The user's refinement request, verbatim or lightly normalized.",
      },
    },
    required: ['refinement'],
  },
  run: async ({ refinement }) => {
    const state = getState();
    if (!state.toc) {
      return 'No TOC exists yet — call generate_toc first.';
    }

    const stylePrompt = getStylePrompt(state.styleId);

    const system = [
      "You revise book tables of contents based on user feedback. Apply the user's requested change while preserving the rest of the structure unless the change implies otherwise. Keep titles concise and section descriptions specific.",
      stylePrompt,
    ]
      .filter(Boolean)
      .join('\n\n');

    const userPrompt = `Current TOC:\n${renderToc(state.toc)}\n\nUser feedback:\n${refinement}\n\nReturn the full revised TOC.`;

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
      return 'Failed to parse the revised TOC. Try again or rephrase the refinement.';
    }

    updateState({ toc });
    return `Revised TOC:\n\n${renderToc(toc)}\n\nShow the user the changes and ask if they want to keep refining or proceed to generation.`;
  },
});

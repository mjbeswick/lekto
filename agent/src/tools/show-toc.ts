import { getState } from '../state.ts';
import { renderToc } from './render.ts';
import type { AgentTool } from './types.ts';

export const showTocTool: AgentTool<Record<string, never>> = {
  name: 'show_toc',
  description: 'Print the current table of contents.',
  input_schema: { type: 'object', properties: {} },
  run: async () => {
    const state = getState();
    if (!state.toc) return 'No TOC has been generated yet.';
    return renderToc(state.toc);
  },
};

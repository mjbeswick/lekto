import Anthropic from '@anthropic-ai/sdk';
import { generateTocTool } from './generate-toc.ts';
import { refineTocTool } from './refine-toc.ts';
import { showTocTool } from './show-toc.ts';
import { generateBookTool } from './generate-book.ts';
import type { AgentTool } from './types.ts';

export type { AgentTool } from './types.ts';

export function buildTools(client: Anthropic): AgentTool[] {
  return [
    generateTocTool(client) as AgentTool,
    refineTocTool(client) as AgentTool,
    showTocTool as AgentTool,
    generateBookTool(client) as AgentTool,
  ];
}

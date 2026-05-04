import type Anthropic from '@anthropic-ai/sdk';

export type AgentTool<I = unknown> = {
  name: string;
  description: string;
  input_schema: Anthropic.Tool.InputSchema;
  run: (input: I) => Promise<string>;
};

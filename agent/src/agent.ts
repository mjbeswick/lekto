import Anthropic from '@anthropic-ai/sdk';
import { buildTools, type AgentTool } from './tools/index.ts';
import { listStyles } from './styles.ts';

const MODEL = 'claude-opus-4-7';

const SYSTEM_PROMPT = `You are an EPUB-book generator agent. Your job is to help the user produce a generated book in EPUB format from a single brief, by orchestrating four tools.

Workflow:
1. The user gives you a brief (already in the first message). Acknowledge it briefly. If style or format are unclear, ask one question to disambiguate — don't ask multiple. Do not generate anything until the user has answered.
2. Call generate_toc with the chosen style and format. Show the resulting TOC to the user.
3. The user will either approve or ask for changes. For changes, call refine_toc with their feedback verbatim. Iterate until the user approves.
4. Once approved, call generate_book. This is long-running. Report when it finishes and where the EPUB was written.

Style presets (pass the id as the 'style' arg):
${listStyles()}

Format choices for generate_toc:
  - narrative: novel-style chapters
  - textbook: chapters with subsections, default for technical books
  - cookbook: problem-solution-discussion recipes
  - pocket_reference: alphabetized lookup entries (each section is one entry)
  - cheat_sheet: dense single-topic reference

Rules:
- Never call generate_book without an explicit user approval of the TOC.
- Don't second-guess the user's style choice — if they say "O'Reilly style", use 'oreilly'.
- Keep your prose between tool calls short. The TOC and book content come from tools — don't restate them.
- If the user's brief is very vague ("write a book about Python"), ask one clarifying question (audience? scope? length?) before generating the TOC.
- Today's date for context: ${new Date().toISOString().slice(0, 10)}.`;

function toToolDefs(tools: AgentTool[]): Anthropic.Tool[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.input_schema,
  }));
}

async function runTool(
  tools: AgentTool[],
  name: string,
  input: unknown,
): Promise<string> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return `Unknown tool: ${name}`;
  try {
    return await tool.run(input);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Tool error: ${msg}`;
  }
}

export type AgentOptions = {
  brief: string;
  outputPath: string;
};

export async function runAgent(opts: AgentOptions): Promise<void> {
  const client = new Anthropic();
  const tools = buildTools(client);
  const toolDefs = toToolDefs(tools);

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: opts.brief },
  ];

  const readline = await import('node:readline/promises');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    while (true) {
      // Drive a single user turn through any tool-use cycles to end_turn.
      while (true) {
        const response = await client.messages.create({
          model: MODEL,
          max_tokens: 16000,
          thinking: { type: 'adaptive' },
          system: SYSTEM_PROMPT,
          tools: toolDefs,
          messages,
        });

        for (const block of response.content) {
          if (block.type === 'text') {
            process.stdout.write(block.text);
          } else if (block.type === 'tool_use') {
            process.stderr.write(`\n[tool: ${block.name}]\n`);
          }
        }
        process.stdout.write('\n');

        messages.push({ role: 'assistant', content: response.content });

        if (response.stop_reason === 'tool_use') {
          const toolUses = response.content.filter(
            (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
          );
          const results: Anthropic.ToolResultBlockParam[] = [];
          for (const t of toolUses) {
            const out = await runTool(tools, t.name, t.input);
            results.push({
              type: 'tool_result',
              tool_use_id: t.id,
              content: out,
            });
          }
          messages.push({ role: 'user', content: results });
          continue;
        }

        if (response.stop_reason !== 'end_turn') {
          process.stderr.write(
            `\n[stop_reason: ${response.stop_reason}; ending turn]\n`,
          );
        }
        break;
      }

      const userInput = (await rl.question('> ')).trim();
      if (!userInput || userInput === '/quit' || userInput === '/exit') break;
      messages.push({ role: 'user', content: userInput });
    }
  } finally {
    rl.close();
  }
}

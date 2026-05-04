export type StylePreset = {
  id: string;
  name: string;
  description: string;
  prompt: string;
};

export const STYLES: Record<string, StylePreset> = {
  oreilly: {
    id: 'oreilly',
    name: "O'Reilly Definitive Guide",
    description:
      'Serious, deep technical detail. "Learning X" / "X: The Definitive Guide" structure with tips/warnings/notes callouts.',
    prompt:
      'Write in the style of an O\'Reilly technical book: authoritative, thorough, and precise. Use callouts (Note, Tip, Warning) where helpful. Prefer concrete examples over abstract theory. Cover edge cases and gotchas explicitly.',
  },
  manning: {
    id: 'manning',
    name: 'Manning In Action',
    description: 'Code-heavy, annotated listings, project-driven chapters.',
    prompt:
      'Write in the style of a Manning "In Action" book: build understanding through working code. Use annotated code listings (with numbered annotations referenced from the prose). Each chapter advances a running project.',
  },
  nostarch: {
    id: 'nostarch',
    name: 'No Starch Press',
    description: 'Playful, hands-on, beginner-friendly.',
    prompt:
      'Write in the style of a No Starch Press book: playful and approachable, hands-on from page one, friendly to beginners but not condescending. Encourage experimentation. Use plain language, avoid jargon without explanation.',
  },
  pragmatic: {
    id: 'pragmatic',
    name: 'Pragmatic Bookshelf',
    description: 'Conversational, opinionated, "what to do on Monday morning."',
    prompt:
      'Write in the style of a Pragmatic Bookshelf book: conversational, opinionated, and immediately practical. Address the reader directly. Make recommendations and explain the tradeoffs. Focus on what works in the real world.',
  },
  headfirst: {
    id: 'headfirst',
    name: 'Visual Textbook',
    description:
      'Visual, conversational, exercises and puzzles, deliberately repetitive for retention.',
    prompt:
      'Write in the style of a visual learning textbook: conversational tone, frequent exercises and "try this" prompts, deliberate repetition of key concepts for retention. Break up prose with sidebars, Q&A boxes, and brain-teasers.',
  },
  knuth: {
    id: 'knuth',
    name: 'Formal / Mathematical',
    description: 'Knuth-style: formal, mathematical, exhaustive.',
    prompt:
      'Write in a formal, mathematical style reminiscent of Knuth\'s "The Art of Computer Programming". Use precise definitions, numbered theorems and lemmas, rigorous proofs where applicable, and exhaustive treatment of the subject.',
  },
  cookbook: {
    id: 'cookbook',
    name: 'Cookbook',
    description: 'Problem → Solution → Discussion recipes.',
    prompt:
      'Write in a "cookbook" style: each section is a self-contained recipe with three parts — Problem (what you want to do), Solution (working code), and Discussion (why it works, alternatives, gotchas).',
  },
  pocket: {
    id: 'pocket',
    name: 'Pocket Reference',
    description: 'O\'Reilly-style alphabetized API/syntax lookup.',
    prompt:
      'Write in the style of an O\'Reilly Pocket Reference: terse, alphabetized lookup entries. Each entry has a name, a one-line summary, signature/syntax, a short description, and a minimal example. Optimize for skimming, not reading cover-to-cover.',
  },
  cheatsheet: {
    id: 'cheatsheet',
    name: 'Cheat Sheet',
    description: 'Single-topic, dense, table-heavy.',
    prompt:
      'Write in the style of a dense single-topic cheat sheet: tables, bullet lists, syntax snippets. No prose paragraphs unless absolutely necessary. Optimize for scanning at a glance.',
  },
};

export function listStyles(): string {
  return Object.values(STYLES)
    .map((s) => `  - ${s.id}: ${s.name} — ${s.description}`)
    .join('\n');
}

export function getStylePrompt(styleId?: string): string {
  if (!styleId) return '';
  const style = STYLES[styleId];
  if (!style) return '';
  return style.prompt;
}

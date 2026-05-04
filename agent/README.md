# Lekto Book Generator Agent

A CLI agent that generates EPUB books from a one-line prompt using the Claude API. It builds a table of contents first, lets you refine it conversationally, then generates every chapter and assembles a valid EPUB.

## Why this exists

This is the prototype for a future web app. Building it as a Claude agent first lets us validate the prompts, the TOC-then-generate workflow, and the EPUB output before committing to a UI.

## Setup

```bash
cd agent
npm install
export ANTHROPIC_API_KEY=sk-ant-...
```

## Usage

```bash
bun run src/index.ts "A pocket reference for Python regex"
bun run src/index.ts -o regex.epub "A pocket reference for Python regex"
```

The agent will:

1. Ask one clarifying question if the brief is vague (audience, scope, length).
2. Generate a table of contents and show it to you.
3. Wait for your feedback. Type natural-language refinements like:
   - `make it more beginner-friendly`
   - `add a chapter on async I/O`
   - `merge chapters 3 and 4`
   - `drop the section on legacy Python 2 syntax`
4. When you're happy, say `looks good, generate it` (or similar). The agent will write every chapter in sequence and emit the EPUB.

Type `/quit` or `/exit` to bail out at any point.

## Style presets

Pass any of these as the style when prompted, or let the agent infer from your brief:

| ID | Description |
|---|---|
| `oreilly` | O'Reilly Definitive Guide — authoritative, deep, callouts |
| `manning` | Manning In Action — code-heavy, project-driven |
| `nostarch` | No Starch — playful, hands-on, beginner-friendly |
| `pragmatic` | Pragmatic Bookshelf — conversational, opinionated |
| `headfirst` | Visual textbook — exercises, repetition for retention |
| `knuth` | Formal/mathematical — precise, exhaustive |
| `cookbook` | Problem → Solution → Discussion recipes |
| `pocket` | O'Reilly Pocket Reference — terse alphabetized lookup |
| `cheatsheet` | Single-topic dense cheat sheet |

## Format choices

- `narrative` — novel-style chapters
- `textbook` — chapters with subsections (default for technical books)
- `cookbook` — recipe-per-section
- `pocket_reference` — flat entry list, each section is one entry
- `cheat_sheet` — dense single-topic reference

## How it works

The agent exposes four tools to Claude (`claude-opus-4-7` with adaptive thinking):

| Tool | What it does |
|---|---|
| `generate_toc` | First call. Produces a structured TOC matching `TocSchema` via `messages.parse()` with a Zod schema. |
| `refine_toc` | Takes a natural-language refinement and returns a revised TOC. |
| `show_toc` | Prints the current TOC. |
| `generate_book` | Iterates over chapters, generates each as XHTML via streaming, assembles the EPUB. |

Chapters are streamed one at a time with `max_tokens: 64000` and adaptive thinking. The EPUB is built directly with `jszip` — minimal valid EPUB 3 with a title page, navigation document (NCX + nav.xhtml), and one XHTML file per chapter.

## Limitations

- Sequential chapter generation. A 12-chapter book takes minutes. Parallelizing is a future TODO.
- Code in technical books should be reviewed; the model can generate plausible-but-broken snippets.
- No images, no cover art generation yet.
- No persistence across runs — the project state lives in memory only.
- Reference formats (`pocket_reference`, `cheat_sheet`) are generated as a single chapter of many entries; very large references will hit `max_tokens` on chapter generation. For those, future work is to switch to per-entry generation.

## Files

```
agent/
├── package.json
├── tsconfig.json
├── README.md
└── src/
    ├── index.ts          # CLI entry
    ├── agent.ts          # Conversational loop
    ├── state.ts          # Book project state (in-memory)
    ├── styles.ts         # Style preset definitions
    ├── types.ts          # Zod schemas + types
    ├── epub.ts           # EPUB 3 writer (jszip-based)
    └── tools/
        ├── index.ts
        ├── types.ts
        ├── render.ts
        ├── generate-toc.ts
        ├── refine-toc.ts
        ├── show-toc.ts
        └── generate-book.ts
```

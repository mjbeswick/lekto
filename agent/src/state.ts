import type { BookState } from './types.ts';

let state: BookState | null = null;

export function initState(prompt: string, outputPath: string): BookState {
  state = {
    prompt,
    generated: [],
    outputPath,
  };
  return state;
}

export function getState(): BookState {
  if (!state) {
    throw new Error('Book state has not been initialized.');
  }
  return state;
}

export function updateState(patch: Partial<BookState>): BookState {
  state = { ...getState(), ...patch };
  return state;
}

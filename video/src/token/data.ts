/**
 * Real token splits from GPT-4o's tokenizer (o200k_base), produced by
 * `npm run tokens`. Re-run it if you change an example: never hand-edit a
 * split, or the reel stops being accurate.
 */

/** "How many r's in strawberry?" → 7 tokens. Leading spaces are part of the token. */
export const QUESTION = [
  { text: "How", id: 5299 },
  { text: " many", id: 1991 },
  { text: " r", id: 428 },
  { text: "'s", id: 885 },
  { text: " in", id: 306 },
  { text: " strawberry", id: 101830 },
  { text: "?", id: 30 },
] as const;

/** Index of " strawberry" in QUESTION. */
export const STRAWBERRY = 5;

/** "Tokenization isn't magic!" → 5 tokens: one long word becomes two pieces. */
export const SENTENCE = [
  { text: "Token", id: 4421, word: 0 },
  { text: "ization", id: 2860, word: 0 },
  { text: " isn't", id: 12471, word: 1 },
  { text: " magic", id: 19745, word: 2 },
  { text: "!", id: 0, word: 3 },
] as const;

export const TOKENIZER_NOTE = "Split by GPT-4o’s tokenizer. Every model has its own.";

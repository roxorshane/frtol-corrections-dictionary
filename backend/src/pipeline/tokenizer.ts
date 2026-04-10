/**
 * Tokenizer — stage 1 of the correction pipeline.
 *
 * Rules: lowercase → strip punctuation → split on whitespace → drop empties.
 */
export function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

import { supabase } from './supabase';

interface Correction {
  pattern: RegExp;
  replacement: string;
}

let corrections: Correction[] = [];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function loadCorrections(): Promise<void> {
  const { data, error } = await supabase
    .from('samples')
    .select('expected, heard, count')
    .order('count', { ascending: false });

  if (error || !data) return;

  // Sort longest heard string first to prevent partial matches swallowing substrings
  const sorted = [...data].sort(
    (a, b) => (b.heard as string).length - (a.heard as string).length,
  );

  corrections = sorted.map((row) => ({
    pattern: new RegExp('\\b' + escapeRegex(row.heard as string) + '\\b', 'gi'),
    replacement: row.expected as string,
  }));

  console.log(`Corrections loaded: ${corrections.length}`);
}

export function applyCorrections(raw: string): string {
  let text = raw;
  for (const c of corrections) {
    text = text.replace(c.pattern, c.replacement);
  }
  return text;
}

export function getCorrectionCount(): number {
  return corrections.length;
}

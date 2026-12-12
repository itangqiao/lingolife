type StoryTextTarget = { text: string; forms: readonly string[] };
export type StoryTargetPiece<T> = { text: string; target: T | null };

function escapeRegex(s:string){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}

/** Split rendered story text while retaining original spelling and target identity. */
export function splitStoryTargetPieces<T extends StoryTextTarget>(
  text: string, targets: readonly T[]
): StoryTargetPiece<T>[] {
  if (!targets.length) return [{ text, target: null }];
  const pattern=new RegExp('(^|[^A-Za-z0-9_])('+[...new Set(targets.flatMap(t=>t.forms))].map(t=>escapeRegex(t)).sort((a,b)=>b.length-a.length).join('|')+')(?=$|[^A-Za-z0-9_])','gi');
  const pieces: StoryTargetPiece<T>[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const start = (match.index ?? 0) + match[1].length;
    const normalized = match[2].toLowerCase();
    const target = targets.find(item => item.text.toLowerCase() === normalized)
      || targets.find(item => item.forms.includes(normalized)) || null;
    if (start > last) pieces.push({ text: text.slice(last, start), target: null });
    pieces.push({ text: match[2], target });
    last = start + match[2].length;
  }
  if (last < text.length) pieces.push({ text: text.slice(last), target: null });
  return pieces;
}

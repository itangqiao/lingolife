// Matching algorithms only; curated word forms live in Lexeme.forms.
export const normalizeStoryTerm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();

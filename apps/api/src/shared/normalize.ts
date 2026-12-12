export function normalizeWord(input: string): string {
  return input.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');
}
export function normalizeName(input: string): string {
  return input.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');
}

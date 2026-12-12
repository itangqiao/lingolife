// Vocabulary list and sprint share this JSON transport, including its error semantics.
export async function vocabularyRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api' + url, { ...init, headers: { 'Content-Type': 'application/json' } });
  const body = await response.json();
  if (!response.ok) {
    throw Error(Array.isArray(body.message) ? body.message.join('；') : body.message || '请求失败');
  }
  return body;
}

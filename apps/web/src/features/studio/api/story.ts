// Keep authorization cleanup scoped to the mounted editor, not a global listener.
export function createStoryStudioRequest(onForbidden: () => void) {
  return async function storyStudioRequest<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch('/api/cms/story' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Lingo-Local-Studio': '1' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    let data;
    try {
      data = await response.json();
    } catch {
      throw Error('内容服务不可用');
    }
    if (response.status === 403) onForbidden();
    if (!response.ok) {
      throw Error(Array.isArray(data.message) ? data.message.join('；') : data.message || '操作失败');
    }
    return data;
  };
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      ...(options.body && typeof options.body === 'string' && !options.headers?.['Content-Type']
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options.headers
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

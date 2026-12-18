// All backend calls go through here. Failures become Error objects with a readable message.
async function request(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* response had no JSON body */
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function listDocuments() {
  const data = await request('/api/documents');
  return data.documents;
}

export async function uploadDocument(file) {
  const form = new FormData();
  form.append('file', file);
  const data = await request('/api/documents', { method: 'POST', body: form });
  return data.document;
}

// Also used to retry. This can take up to a minute while the AI works.
export async function generateOverview(id) {
  const data = await request(`/api/documents/${id}/overview`, { method: 'POST' });
  return data.overview;
}

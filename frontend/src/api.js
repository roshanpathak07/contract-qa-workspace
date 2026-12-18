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

export async function getOverview(id) {
  try {
    const data = await request(`/api/documents/${id}/overview`);
    return data.overview;
  } catch (err) {
    if (err.message.startsWith('No overview has been generated')) return null;
    throw err;
  }
}

export async function saveOverview(id, values) {
  const data = await request(`/api/documents/${id}/overview`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
  return data.overview;
}

export async function getDocumentText(id) {
  const res = await fetch(`/api/documents/${id}/file`);
  if (!res.ok) throw new Error('Could not load the file preview.');
  return res.text();
}

export async function getChat(id) {
  const data = await request(`/api/documents/${id}/chat`);
  return data.messages;
}

// Returns { messages: [user, assistant], toolCalls }. Can take up to a minute.
export async function sendChatMessage(id, message) {
  return request(`/api/documents/${id}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
}

export async function clearChat(id) {
  return request(`/api/documents/${id}/chat`, { method: 'DELETE' });
}

export async function deleteDocument(id) {
  return request(`/api/documents/${id}`, { method: 'DELETE' });
}

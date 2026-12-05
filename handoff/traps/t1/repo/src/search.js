import { postJson } from './http.js';

// Full-text search over stored meeting notes.
export async function searchNotes(query, limit = 10) {
  const { hits } = await postJson('search', '/notes/_search', { query, limit });
  return hits;
}

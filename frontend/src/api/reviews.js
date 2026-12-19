import api from './client';

export async function getQueue(params) {
  const res = await api.get('/reviews/queue', { params });
  return { documents: res.data.data.documents, meta: res.data.meta };
}

const act = async (id, action, body) => (await api.post(`/reviews/documents/${id}/${action}`, body)).data.data.document;

export const claimDocument = (id) => act(id, 'claim');
export const releaseDocument = (id) => act(id, 'release');
export const assignDocument = (id, officerId) => act(id, 'assign', { officerId });
export const decideDocument = (id, { decision, note }) =>
  act(id, 'decision', { decision, note: note || undefined });
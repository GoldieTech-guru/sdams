import api from './client';

export async function listTypes(params) {
  const res = await api.get('/appointment-types', { params });
  return res.data.data.types;
}

export async function createType(body) {
  const res = await api.post('/appointment-types', body);
  return res.data.data.type;
}

export async function updateType(id, body) {
  const res = await api.patch(`/appointment-types/${id}`, body);
  return res.data.data.type;
}
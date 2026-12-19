import api from './client';

export async function listSlots(params) {
  const res = await api.get('/slots', { params });
  return res.data.data.slots;
}

export async function createSlot(body) {
  const res = await api.post('/slots', body);
  return res.data.data.slot;
}

export async function generateSlots(body) {
  const res = await api.post('/slots/generate', body);
  return res.data.data;
}

export async function setSlotOpen(id, isOpen) {
  const res = await api.patch(`/slots/${id}`, { isOpen });
  return res.data.data.slot;
}
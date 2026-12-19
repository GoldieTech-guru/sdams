import api from './client';

export async function listAppointments(params) {
  const res = await api.get('/appointments', { params });
  return { appointments: res.data.data.appointments, meta: res.data.meta };
}

export async function getAppointment(id) {
  const res = await api.get(`/appointments/${id}`);
  return res.data.data.appointment;
}

export async function bookAppointment({ slotId, notes }) {
  const res = await api.post('/appointments', { slotId, notes: notes || undefined });
  return res.data.data.appointment;
}

export async function rescheduleAppointment(id, newSlotId) {
  const res = await api.post(`/appointments/${id}/reschedule`, { newSlotId });
  return res.data.data.appointment;
}

export async function cancelAppointment(id, reason) {
  const res = await api.post(`/appointments/${id}/cancel`, { reason: reason || undefined });
  return res.data.data.appointment;
}

export async function changeAppointmentStatus(id, { status, note }) {
  const res = await api.patch(`/appointments/${id}/status`, { status, note: note || undefined });
  return res.data.data.appointment;
}
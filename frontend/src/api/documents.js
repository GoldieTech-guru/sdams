import api from './client';
import { downloadFile } from './download';

export async function listDocuments(params) {
  const res = await api.get('/documents', { params });
  return { documents: res.data.data.documents, meta: res.data.meta };
}

export async function getDocument(id) {
  const res = await api.get(`/documents/${id}`);
  return res.data.data.document;
}

export async function uploadDocument({ file, category, appointmentId, replacesId }) {
  const form = new FormData();
  if (category) form.append('category', category);
  if (appointmentId) form.append('appointmentId', appointmentId);
  if (replacesId) form.append('replacesId', replacesId);
  form.append('file', file);

  // The explicit header stops axios from turning the form into JSON.
  const res = await api.post('/documents', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data.data.document;
}

export const downloadDocument = (id) => downloadFile(`/documents/${id}/download`, 'document');
import api from './client';

export function filenameFromDisposition(header, fallback) {
  if (!header) return fallback;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      /* fall through to the plain filename */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : fallback;
}

// Fetches a file with the session cookie and saves it through the browser.
export async function downloadFile(url, fallbackName, params) {
  let response;
  try {
    response = await api.get(url, { responseType: 'blob', params });
  } catch (error) {
    // Error bodies arrive as a Blob here. Turn them back into JSON so messages show properly.
    if (error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text());
      } catch {
        /* keep the original response */
      }
    }
    throw error;
  }

  const name = filenameFromDisposition(response.headers['content-disposition'], fallbackName);
  const objectUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      url.hostname = 'sdams-api.onrender.com';
      url.protocol = 'https:';

      return fetch(new Request(url, request));
    }

    return env.ASSETS.fetch(request);
  },
};
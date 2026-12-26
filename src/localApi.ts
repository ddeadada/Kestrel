// Vite proxies local API calls to the development server.
const port = ['8788', '8789'].includes(window.location.port) ? window.location.port : '8787';
export const localApiUrl = 'http://localhost:' + port + '/v1';

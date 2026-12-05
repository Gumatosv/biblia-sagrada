const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function setupProxy(app) {
  // Preserve the browser's Origin so the API can validate the frontend address.
  // CRA's package.json proxy replaces it with the backend URL.
  app.use(createProxyMiddleware('/api', {
    target: 'http://127.0.0.1:3001',
    changeOrigin: true,
    onError(error, req, res) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ message: 'Serviço temporariamente indisponível. Tente novamente em instantes.' }));
    },
  }));
};

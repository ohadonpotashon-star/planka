import http from 'node:http';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { api } from './routes.js';

const port = Number(process.env.PORT || 3001);

const app = express();
app.disable('x-powered-by');

app.use('/api', api);

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'גוף הבקשה אינו JSON תקין' });
  }
  console.error('[server]', error);
  res.status(500).json({ error: 'שגיאת שרת, נסו שוב' });
});

const server = http.createServer(app);

const vite = await createViteServer({
  server: {
    middlewareMode: true,
    hmr: { server },
  },
  appType: 'spa',
});

app.use(vite.middlewares);

server.listen(port, '0.0.0.0', () => {
  console.log(`[carlog] dev server listening on http://0.0.0.0:${port}`);
});

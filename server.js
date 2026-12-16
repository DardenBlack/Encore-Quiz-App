import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createMusicRouter } from './music-api.js';
const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
app.use('/api', createMusicRouter());
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(root, 'dist')));
  app.get('/{*path}', (_, res) => res.sendFile(path.join(root, 'dist/index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: process.env.NODE_ENV === 'test' ? false : undefined }, appType: 'spa' });
  app.use(vite.middlewares);
}
const port = Number(process.env.PORT) || 5173;
app.listen(port, '0.0.0.0', () => console.log(`Encore is ready at http://localhost:${port}`));

import express from 'express';
import { createMusicRouter } from '../music-api.js';

// Optional same-provider proxy for static sites whose visitors cannot access
// iTunes directly. Set MUSIC_ALLOWED_ORIGINS to the frontend's origins.
const app = express();
app.use((req, res, next) => {
  const allowed = (process.env.MUSIC_ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean);
  const origin = req.headers.origin;
  if (origin && !allowed.includes(origin)) return res.status(403).json({ error: 'This site is not allowed to use the music API.' });
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  if (req.method !== 'GET') return res.sendStatus(405);
  next();
});
app.use('/api', createMusicRouter());
export default app;

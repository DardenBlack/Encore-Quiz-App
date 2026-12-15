// A static-only host: deliberately has no API routes or SPA fallback.
import express from 'express';
import path from 'node:path';
const app = express();
const dist = path.resolve('dist');
app.use('/music-quiz', express.static(dist));
app.use(express.static(dist));
app.listen(4173, '127.0.0.1');

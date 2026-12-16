import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import path from 'node:path';

// Watch only server source. Node's general module watcher also sees Vite's
// temporary config modules and can restart continuously as those are rebuilt.
const root = process.cwd();
const serverFiles = new Set(['server.js', 'music-api.js', 'src/music-catalog.js', 'src/game-catalog.js', 'src/game-soundtracks.js']);
let child;
let timer;
let restartPending = false;
let stopping = false;

function start() {
  child = spawn(process.execPath, ['server.js'], { stdio: 'inherit', env: process.env });
  child.once('exit', () => {
    child = null;
    if (stopping) process.exit(0);
    if (restartPending) { restartPending = false; start(); }
  });
}

const watchers = ['', 'src'].map(directory => watch(path.join(root, directory), (_, filename) => {
  if (!filename || stopping || !serverFiles.has(path.posix.join(directory, String(filename)))) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    console.log('Restarting the local music API…');
    if (child) { restartPending = true; child.kill('SIGTERM'); } else start();
  }, 100);
}));

function stop(signal) {
  stopping = true;
  clearTimeout(timer);
  watchers.forEach(watcher => watcher.close());
  if (child) child.kill(signal); else process.exit(0);
}
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));
start();

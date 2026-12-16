export const ARTISTS = ['Taylor Swift', 'The Weeknd', 'Daft Punk', 'Billie Eilish', 'Drake', 'Arctic Monkeys', 'Adele', 'Bruno Mars'];
export { GENRES } from './genre-catalog.js';
export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function songKey(name) { return name.toLowerCase().replace(/\s*[([][^\])]*[\])]\s*/g, '').trim(); }
const trackKey = track => track.kind === 'game' ? `${track.artistId}:${songKey(track.title)}` : songKey(track.title);
export function makeQuestions(tracks, { balanced = false } = {}) {
  const unique = [...new Map(tracks.map(t => [trackKey(t), t])).values()];
  if (unique.length < 10) throw new Error('We couldn’t find 10 playable songs. Try another artist or playlist.');
  let selected = shuffle(unique).slice(0, 10);
  if (balanced) {
    const groups = new Map();
    for (const track of shuffle(unique)) {
      const key = track.artistId || track.artist;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(track);
    }
    const pools = shuffle([...groups.values()]);
    selected = [];
    while (selected.length < 10) {
      for (const pool of pools) {
        if (pool.length && selected.length < 10) selected.push(pool.pop());
      }
    }
  }
  return shuffle(selected).map(track => ({
    ...track,
    options: shuffle([track, ...shuffle(unique.filter(t => trackKey(t) !== trackKey(track))).slice(0, 3)])
      .map(({ id, title, artist, artwork }) => ({ id, title, artist, artwork })),
  }));
}

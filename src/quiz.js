export const ARTISTS = ['Taylor Swift', 'The Weeknd', 'Daft Punk', 'Billie Eilish', 'Drake', 'Arctic Monkeys', 'Adele', 'Bruno Mars'];
export const GENRES = {
  'Pop hits': ['Taylor Swift', 'Dua Lipa', 'Bruno Mars'],
  'Indie & alternative': ['Arctic Monkeys', 'Tame Impala', 'The Strokes'],
  'Hip-hop & R&B': ['Kendrick Lamar', 'SZA', 'Drake'],
  'Rock classics': ['Queen', 'Fleetwood Mac', 'David Bowie'],
  'Electronic': ['Daft Punk', 'Calvin Harris', 'Avicii'],
  'Throwback favorites': ['ABBA', 'Britney Spears', 'Backstreet Boys'],
};
export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function songKey(name) { return name.toLowerCase().replace(/\s*[([][^\])]*[\])]\s*/g, '').trim(); }
export function makeQuestions(tracks, { balanced = false } = {}) {
  const unique = [...new Map(tracks.map(t => [songKey(t.title), t])).values()];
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
    options: shuffle([track, ...shuffle(unique.filter(t => songKey(t.title) !== songKey(track.title))).slice(0, 3)])
      .map(({ id, title, artist, artwork }) => ({ id, title, artist, artwork })),
  }));
}

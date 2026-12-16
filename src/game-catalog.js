export function soundtrackRequest(games) {
  return new URLSearchParams({
    id: [...new Set(games.flatMap(game => game.collectionIds))].sort((a, b) => a - b).join(','),
    entity: 'song', limit: '200', country: 'US',
  });
}

export function normalizeSoundtracks(data, games) {
  if (!Array.isArray(data?.results)) throw new Error('The music library returned an invalid response. Please try again.');
  const collections = new Map(games.flatMap(game => game.collectionIds.map(id => [String(id), game])));
  return data.results.flatMap(track => {
    const game = collections.get(String(track.collectionId));
    if (!game || !track.trackId || !track.trackName || !track.previewUrl) return [];
    return [{
      id: `${game.id}:${track.trackId}`, kind: 'game', artistId: game.id,
      title: track.trackName, artist: game.name, composer: track.artistName,
      preview: track.previewUrl, artwork: track.artworkUrl100?.replace('100x100bb', '300x300bb'), url: track.trackViewUrl,
    }];
  });
}

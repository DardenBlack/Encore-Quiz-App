// Shared by the local API and the static browser client.
export function artistSearchParams(term) {
  return new URLSearchParams({ term, entity: 'musicArtist', attribute: 'artistTerm', media: 'music', country: 'US', limit: '20' });
}

export function trackRequest(artist) {
  return typeof artist === 'object'
    ? { endpoint: 'lookup', params: new URLSearchParams({ id: String(artist.id), entity: 'song', limit: '200', country: 'US' }) }
    : { endpoint: 'search', params: new URLSearchParams({ term: artist, entity: 'song', attribute: 'artistTerm', limit: '50', country: 'US', media: 'music' }) };
}

function results(data) {
  if (!Array.isArray(data?.results)) throw new Error('The music library returned an invalid response. Please try again.');
  return data.results;
}

export function normalizeArtists(data) {
  const artists = results(data).filter(a => a.artistId && a.artistName).map(a => ({ id: a.artistId, name: a.artistName, genre: a.primaryGenreName || 'Artist', url: a.artistLinkUrl || a.artistViewUrl }));
  return [...new Map(artists.map(a => [a.id, a])).values()];
}

export function normalizeTracks(data, artist) {
  return results(data).filter(t => t.previewUrl && t.trackName && t.artistName && (typeof artist === 'object' ? String(t.artistId) === String(artist.id) : t.artistName.toLowerCase().includes(artist.toLowerCase()))).map(t => ({ id: t.trackId, artistId: t.artistId, title: t.trackName, artist: t.artistName, preview: t.previewUrl, artwork: t.artworkUrl100?.replace('100x100bb', '300x300bb'), url: t.trackViewUrl }));
}

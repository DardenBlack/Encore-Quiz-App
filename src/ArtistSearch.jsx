import { useEffect, useState } from 'react';
import { Check, Heart, LoaderCircle, Mic2, Search } from 'lucide-react';
import { ARTISTS } from './quiz';

export function WishlistButton({ artist, wishlist, onToggle, disabled }) {
  const saved = wishlist.some(a => a.id === artist.id);
  return <button type="button" className={`wishlist-toggle ${saved ? 'saved' : ''}`} aria-label={`${saved ? 'Remove' : 'Save'} ${artist.name}${saved ? ' from' : ' to'} wishlist`} aria-pressed={saved} onClick={() => onToggle(artist)} disabled={disabled}><Heart size={17} fill={saved ? 'currentColor' : 'none'}/></button>;
}

export default function ArtistSearch({ selected, onSelect, wishlist, onToggle, disabled = false }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) { setResults([]); setStatus('idle'); setError(''); return; }
    const controller = new AbortController();
    setStatus('loading'); setResults([]); setError('');
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/artists?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Artist search failed. Please try again.');
        if (!controller.signal.aborted) { setResults(data); setStatus('done'); }
      } catch (err) {
        if (!controller.signal.aborted) { setError(err.message); setStatus('error'); }
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, retry]);
  function changeQuery(value) { setQuery(value); setResults([]); setStatus(value.trim().length >= 2 ? 'loading' : 'idle'); onSelect(null); }

  return <div className="artist-search">
    <label className="search-field"><Search size={18}/><input aria-label="Search iTunes artists" placeholder="Search any artist…" value={query} onChange={e => changeQuery(e.target.value)} maxLength={100} disabled={disabled}/>{status === 'loading' && <LoaderCircle className="spin" size={16}/>}</label>
    {!query && <><p className="search-caption">Search the iTunes artist catalog, or try a favorite:</p><div className="artist-options">{ARTISTS.map(name => <button type="button" disabled={disabled} key={name} onClick={() => changeQuery(name)}>{name}</button>)}</div></>}
    <div className="search-status" role="status" aria-live="polite">{status === 'loading' ? 'Searching iTunes artists…' : status === 'done' && !results.length ? 'No artists found. Try another name or spelling.' : query.trim().length === 1 ? 'Enter at least two characters to search.' : ''}</div>
    {status === 'error' && <div className="search-error" role="alert"><span>{error}</span><button type="button" disabled={disabled} onClick={() => setRetry(n => n + 1)}>Retry search</button></div>}
    {!!results.length && <div className="artist-results" aria-label="Artist search results">{results.map(artist => <div className={`artist-result ${selected?.id === artist.id ? 'is-selected' : ''}`} key={artist.id}>
      <button type="button" className="artist-select" aria-label={`Select ${artist.name}`} aria-pressed={selected?.id === artist.id} disabled={disabled} onClick={() => onSelect(artist)}><span className="artist-avatar"><Mic2 size={18}/></span><span><strong>{artist.name}</strong><small>{artist.genre}</small></span>{selected?.id === artist.id && <Check size={17}/>}</button>
      <WishlistButton artist={artist} wishlist={wishlist} onToggle={onToggle} disabled={disabled}/>
    </div>)}</div>}
    {selected && <div className="selected-artist"><span><Check size={15}/> Solo quiz: <strong>{selected.name}</strong></span><WishlistButton artist={selected} wishlist={wishlist} onToggle={onToggle} disabled={disabled}/></div>}
  </div>;
}

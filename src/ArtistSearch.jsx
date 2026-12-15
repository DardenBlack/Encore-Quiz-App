import { useEffect, useState } from 'react';
import { Check, Heart, LoaderCircle, Mic2, Search } from 'lucide-react';
import { ARTISTS } from './quiz';
import { searchArtists } from './music-client';
import { useLanguage } from './i18n';
import { featuredArtist } from './featured-artists';
export function WishlistButton({
  artist,
  wishlist,
  onToggle,
  disabled
}) {
  const {
    t
  } = useLanguage();
  const saved = wishlist.some(a => a.id === artist.id);
  return <button type="button" className={`wishlist-toggle ${saved ? 'saved' : ''}`} aria-label={t(saved ? 'Remove {artist} from wishlist' : 'Save {artist} to wishlist', {
    artist: artist.name
  })} aria-pressed={saved} onClick={() => onToggle(artist)} disabled={disabled}><Heart size={17} fill={saved ? 'currentColor' : 'none'} /></button>;
}
export default function ArtistSearch({
  selected,
  onSelect,
  wishlist,
  onToggle,
  disabled = false
}) {
  const {
    t
  } = useLanguage();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setStatus('idle');
      setError('');
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    setResults([]);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const data = await searchArtists(term, {
          signal: controller.signal
        });
        if (!controller.signal.aborted) {
          setResults(data.artists);
          setFeaturedOnly(Boolean(data.featuredOnly));
          setStatus('done');
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
          setStatus('error');
        }
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, retry]);
  function changeQuery(value) {
    setFeaturedOnly(false);
    setQuery(value);
    setResults([]);
    setStatus(value.trim().length >= 2 ? 'loading' : 'idle');
    onSelect(null);
  }
  return <div className="artist-search">
    <label className="search-field"><Search size={18} /><input aria-label={t("Search iTunes artists")} placeholder={t("Search any artist…")} value={query} onChange={e => changeQuery(e.target.value)} maxLength={100} disabled={disabled} />{status === 'loading' && <LoaderCircle className="spin" size={16} />}</label>
    {!query && <><p className="search-caption">{t("Search the iTunes artist catalog, or try a favorite:")}</p><div className="artist-options">{ARTISTS.map(name => <button type="button" disabled={disabled} key={name} onClick={() => onSelect(featuredArtist(name))}>{name}</button>)}</div></>}
    {featuredOnly && <p className="search-caption" role="status">{t('Live search is unavailable. Showing matching featured artists.')}</p>}
    <div className="search-status" role="status" aria-live="polite">{status === 'loading' ? t("Searching iTunes artists…") : status === 'done' && !results.length ? t("No artists found. Try another name or spelling.") : query.trim().length === 1 ? t("Enter at least two characters to search.") : ''}</div>
    {status === 'error' && <div className="search-error" role="alert"><span>{t(error)}</span><button type="button" disabled={disabled} onClick={() => setRetry(n => n + 1)}>{t("Retry search")}</button></div>}
    {!!results.length && <div className="artist-results" aria-label={t("Artist search results")}>{results.map(artist => <div className={`artist-result ${selected?.id === artist.id ? 'is-selected' : ''}`} key={artist.id}>
      <button type="button" className="artist-select" aria-label={t("Select {artist}", { artist: artist.name })} aria-pressed={selected?.id === artist.id} disabled={disabled} onClick={() => onSelect(artist)}><span className="artist-avatar"><Mic2 size={18} /></span><span><strong>{artist.name}</strong><small>{t(artist.genre)}</small></span>{selected?.id === artist.id && <Check size={17} />}</button>
      <WishlistButton artist={artist} wishlist={wishlist} onToggle={onToggle} disabled={disabled} />
    </div>)}</div>}
    {selected && <div className="selected-artist"><span><Check size={15} /> {t("Solo quiz:")} <strong>{selected.name}</strong></span><WishlistButton artist={selected} wishlist={wishlist} onToggle={onToggle} disabled={disabled} /></div>}
  </div>;
}

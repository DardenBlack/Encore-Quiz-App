import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, ArrowRight, Music2, Headphones, Shuffle, Mic2, ListMusic, Play, Pause, X, Check, ChevronLeft, Volume2, VolumeX, Trophy, RotateCcw, Clock3, Disc3, Sparkles, Heart, LoaderCircle } from 'lucide-react';
import { GENRES, makeQuestions, shuffle } from './quiz';
import ArtistSearch, { WishlistButton } from './ArtistSearch';
import AnswerOption from './AnswerOption';
import { getTracks } from './music-client';
import { readWishlist, WISHLIST_KEY } from './wishlist';
import { LanguageProvider, LanguageSelector, useLanguage } from './i18n';
import { FEATURED_ARTISTS, featuredArtist } from './featured-artists';
import { GAME_GENRE, gameSoundtrack } from './game-soundtracks';
import './styles.css';
const MODES = [{
  id: 'artist',
  title: 'The artist quiz',
  tag: 'FOR THE SUPERFANS',
  text: 'One artist. Ten tracks. How well do you really know your favorites?',
  icon: Mic2,
  color: 'pink',
  footer: 'Pick your artist',
  image: 'photo-1516280440614-37939bbacd81'
}, {
  id: 'playlist',
  title: 'Find your frequency',
  tag: 'STAY IN YOUR ELEMENT',
  text: 'Pop anthems or indie gems? Put your favorite genre to the test.',
  icon: ListMusic,
  color: 'green',
  footer: 'Explore playlists',
  image: 'photo-1470225620780-dba8ba36b745'
}, {
  id: 'random',
  title: 'Expect the unexpected',
  tag: 'A LITTLE BIT OF EVERYTHING',
  text: 'Any artist. Any genre. A wild mix for the musically adventurous.',
  icon: Shuffle,
  color: 'purple',
  footer: 'Surprise me',
  image: 'photo-1493225457124-a3eb161ffa5f'
}];
const img = (id, width = 700) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
function readHistory() {
  try {
    return JSON.parse(localStorage.getItem('encore-history') || '[]');
  } catch {
    return [];
  }
}
function App() {
  const {
    language,
    t
  } = useLanguage();
  const [view, setView] = useState('home');
  const [modal, setModal] = useState(null);
  const [mode, setMode] = useState('random');
  const [selection, setSelection] = useState('Taylor Swift');
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [selectedGenreArtists, setSelectedGenreArtists] = useState(() => new Set(GENRES['Pop hits']));
  const [quizConfig, setQuizConfig] = useState({
    mode: 'random',
    label: 'The random mix',
    artist: null
  });
  const [wishlist, setWishlist] = useState(readWishlist);
  const [wishlistMessage, setWishlistMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [questions, setQuestions] = useState([]);
  const [round, setRound] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [history, setHistory] = useState(readHistory);
  const [active, setActive] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioError, setAudioError] = useState('');
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const audio = useRef(null);
  const advanceTimer = useRef(null);
  const answered = useRef(false);
  const request = useRef(0);
  const dialogRef = useRef(null);
  const question = questions[round];
  const score = answers.filter(a => a.correct).length;
  const quizLabel = quizConfig.mode === 'artist' ? quizConfig.label : t(quizConfig.label);
  useEffect(() => () => {
    clearTimeout(advanceTimer.current);
    audio.current?.pause();
  }, []);
  useEffect(() => {
    if (view !== 'quiz' || !question) return;
    answered.current = false;
    setElapsed(0);
    setActive(false);
    setAudioError('');
    const player = new Audio(question.preview);
    let clipTimer;
    player.muted = muted;
    audio.current = player;
    player.ontimeupdate = () => {
      setElapsed(Math.min(player.currentTime, 10));
      if (player.currentTime >= 10) {
        player.pause();
        setActive(false);
      }
    };
    player.onended = () => setActive(false);
    player.onerror = () => {
      setActive(false);
      setAudioError('This preview couldn’t load. Retry playback or skip this song.');
    };
    player.onplaying = () => {
      setActive(true);
      setAudioError('');
      clearTimeout(clipTimer);
      clipTimer = setTimeout(() => {
        player.pause();
        setElapsed(10);
      }, Math.max(0, (10 - player.currentTime) * 1000));
    };
    player.onpause = () => {
      clearTimeout(clipTimer);
      setActive(false);
    };
    player.play().catch(() => setActive(false));
    return () => {
      clearTimeout(clipTimer);
      player.pause();
      player.removeAttribute('src');
      player.load();
    };
  }, [round, questions, view]);
  useEffect(() => {
    if (audio.current) audio.current.muted = muted;
  }, [muted]);
  useEffect(() => {
    if (!modal) return;
    const previousFocus = document.activeElement;
    const handler = e => {
      if (e.key === 'Escape' && !loading) {
        setModal(null);
        setError('');
      }
      if (e.key === 'Tab') {
        const elements = dialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href]');
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
      previousFocus?.focus();
    };
  }, [modal, loading]);
  useEffect(() => {
    if (view !== 'quiz') return;
    const handler = e => {
      if (leaving || modal || e.repeat || (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) return;
      const index = Number(e.key) - 1;
      if (index >= 0 && index < 4) choose(question.options[index]);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });
  function openMode(id, preset, genreArtists) {
    setMode(id);
    setError('');
    setWishlistMessage('');
    if (id === 'artist') setSelectedArtist(typeof preset === 'object' ? preset : selectedArtist?.name === preset ? selectedArtist : null);
    const nextSelection = typeof preset === 'object' ? preset.name : preset || (id === 'artist' ? '' : 'Pop hits');
    setSelection(nextSelection);
    if (id === 'playlist') setSelectedGenreArtists(new Set(genreArtists ? genreArtists.filter(name => GENRES[nextSelection].includes(name)) : GENRES[nextSelection]));
    setModal('setup');
  }
  function selectGenre(genre) {
    setSelection(genre);
    setSelectedGenreArtists(new Set(GENRES[genre]));
    setWishlistMessage('');
    setError('');
  }
  function toggleGenreArtist(name) {
    setSelectedGenreArtists(current => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
    setError('');
  }
  function toggleWishlist(artist) {
    const saved = wishlist.some(a => a.id === artist.id);
    const next = saved ? wishlist.filter(a => a.id !== artist.id) : [...wishlist, artist];
    setWishlist(next);
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
      setWishlistMessage({
        key: saved ? '{artist} removed from your wishlist.' : '{artist} saved to your wishlist.',
        values: {
          artist: artist.name
        }
      });
    } catch {
      setWishlistMessage('Your wishlist was updated for this session, but this browser couldn’t save it for next time.');
    }
  }
  function openWishlist() {
    setWishlistMessage('');
    setError('');
    setModal('wishlist');
  }
  async function startQuiz() {
    if (mode === 'artist' && !selectedArtist) {
      setError('Select an artist from the search results first.');
      return;
    }
    if (mode === 'wishlist' && !wishlist.length) {
      setError('Save at least one artist to start your wishlist mix.');
      return;
    }
    if (mode === 'playlist' && !selectedGenreArtists.size) {
      setError(selection === GAME_GENRE ? 'Select at least one game for your quiz.' : 'Select at least one artist for your genre quiz.');
      return;
    }
    const currentRequest = ++request.current;
    setLoading(true);
    setError('');
    try {
      const artists = mode === 'artist' ? [selectedArtist] : mode === 'wishlist' ? shuffle(wishlist).slice(0, 10) : mode === 'playlist' ? shuffle([...selectedGenreArtists]).slice(0, 10).map(name => selection === GAME_GENRE ? gameSoundtrack(name) : featuredArtist(name)) : shuffle(FEATURED_ARTISTS).slice(0, 10);
      const tracks = await getTracks(artists.length === 1 ? artists[0] : artists);
      if (currentRequest !== request.current) return;
      if (mode === 'wishlist') {
        const missing = artists.find(artist => !tracks.some(track => String(track.artistId) === String(artist.id)));
        if (missing) throw Object.assign(new Error('No playable previews were found for {artist}. Remove them from this mix or try again later.'), { values: { artist: missing.name } });
      }
      if (!tracks.length) throw new Error('No songs found. Try another artist.');
      const next = makeQuestions(tracks, {
        balanced: mode !== 'artist'
      });
      setQuizConfig({
        mode,
        label: mode === 'wishlist' ? 'Your wishlist mix' : mode === 'random' ? 'The random mix' : mode === 'artist' ? selectedArtist.name : selection,
        artist: mode === 'artist' ? selectedArtist : null,
        genreArtists: mode === 'playlist' ? [...selectedGenreArtists] : undefined
      });
      if (mode === 'artist') setSelection(selectedArtist.name);
      setQuestions(next);
      setRound(0);
      setAnswers([]);
      setModal(null);
      setView('quiz');
      window.scrollTo(0, 0);
    } catch (err) {
      setError({
        key: err.message,
        values: err.values
      });
    } finally {
      if (currentRequest === request.current) setLoading(false);
    }
  }
  function choose(choice) {
    if (answered.current || leaving) return;
    answered.current = true;
    audio.current?.pause();
    setActive(false);
    const nextAnswers = [...answers, {
      ...question,
      choice: choice?.title || null,
      choiceId: choice?.id,
      choiceArtist: choice?.artist,
      correct: choice?.id === question.id
    }];
    setAnswers(nextAnswers);
    advanceTimer.current = setTimeout(() => {
      if (round < 9) setRound(r => r + 1);else {
        const result = {
          id: Date.now(),
          date: new Date().toISOString(),
          mode: quizConfig.mode,
          selection: quizConfig.label,
          score: nextAnswers.filter(a => a.correct).length
        };
        const nextHistory = [result, ...history].slice(0, 50);
        setHistory(nextHistory);
        try {
          localStorage.setItem('encore-history', JSON.stringify(nextHistory));
        } catch {/* private browsing can disable storage */}
        setView('results');
      }
    }, 1000);
  }
  function toggleAudio() {
    const player = audio.current;
    if (!player || answered.current) return;
    if (active) player.pause();else {
      if (player.currentTime >= 10) player.currentTime = 0;
      player.play().catch(() => setAudioError('Playback couldn’t start. Check your connection and try again.'));
    }
  }
  function home() {
    clearTimeout(advanceTimer.current);
    audio.current?.pause();
    setView('home');
    setLeaving(false);
  }
  return <div className="app">
    <header className="header"><div className="nav-wrap"><a className="brand" href="#" onClick={e => {
          e.preventDefault();
          if (view === 'quiz') {
            audio.current?.pause();
            setLeaving(true);
          } else home();
        }} aria-label={t("Encore home")}><span className="brand-icon"><Music2 size={22} strokeWidth={2.6} /></span>encore<span className="brand-dot">.</span></a>
      <nav aria-label={t("Main navigation")}><button className={view === 'home' ? 'nav-active' : ''} onClick={() => {
            if (view === 'quiz') {
              audio.current?.pause();
              setLeaving(true);
            } else home();
          }}>{t("Discover")}</button><button onClick={() => setModal('how')}>{t("How to play")}</button></nav>
      <div className="nav-actions"><LanguageSelector /><button className="history-button" aria-label={t("Artist wishlist, {count} saved", { count: wishlist.length })} onClick={openWishlist}><Heart size={16} /><span>{t("Wishlist")}</span><span className="activity-count">{wishlist.length}</span></button><button className="history-button" aria-label={t("My activity")} onClick={() => setModal('history')}><Trophy size={16} /><span>{t("My activity")}</span><span className="activity-count">{history.length}</span></button></div>
    </div></header>

    {view === 'home' && <main className="home container">
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="little-line" /> {t("LESS SCROLLING. MORE LISTENING.")}</div><h1>{t("You know the song.")}<br />{t("But can you")} <span>{t("name it?")}<svg viewBox="0 0 355 15" preserveAspectRatio="none"><path d="M3 11 Q170 -4 352 9" /></svg></span></h1><p>{t("That first beat. That familiar voice. That")} <em>{t("“I know this one.”")}</em><br className="desktop-break" /> {t("Put your music memory to the test, ten seconds at a time.")}</p><button className="primary hero-button" onClick={() => openMode('random')}>{t("Let’s play")} <ArrowUpRight size={19} /></button><div className="hero-note"><Headphones size={15} /> {t("Better with headphones. Always.")}</div></div>
        <div className="hero-art" aria-hidden="true"><div className="art-grid" /><span className="art-spark spark-one">✦</span><span className="art-spark spark-two">✳</span><div className="vinyl"><div className="vinyl-groove" /><div className="record-label"><span>{t("ENCORE RECORDS")}</span><Music2 size={34} /><small>{t("SIDE A · GOOD TIMES")}</small><i /></div></div><div className="album-sleeve"><div className="sleeve-top">{t("THE SOUNDTRACK")}<br />{t("TO YOUR GOOD TIMES.")}</div><div className="sleeve-shape shape-one" /><div className="sleeve-shape shape-two" /><div className="sleeve-shape shape-three" /><div className="sleeve-bottom"><span>{t("PLAY IT.")}<br />{t("KNOW IT.")}</span><span>{t("VOL.")}<br />001</span></div></div><div className="floating-note"><span className="note-circle"><Music2 size={17} /></span><div>{t("Your next “oh, I know this!”")}<small>{t("is just a play away.")}</small></div><span className="note-wave">▂▅▃▇▅</span></div><div className="art-caption">{t("MADE FOR YOUR INNER MUSIC NERD")} <ArrowUpRight size={13} /></div></div>
      </section>

      <div className="rules-strip"><div><span className="rule-icon"><Disc3 size={19} /></span><strong>{t("10 songs")}</strong><span>{t("A little musical journey")}</span></div><span className="strip-divider" /><div><span className="rule-icon"><Clock3 size={19} /></span><strong>{t("10 seconds")}</strong><span>{t("Just enough to know")}</span></div><span className="strip-divider" /><div><span className="rule-icon"><ListMusic size={19} /></span><strong>{t("4 choices")}</strong><span>{t("Trust your first instinct")}</span></div><span className="strip-divider" /><div><span className="rule-icon"><Trophy size={19} /></span><strong>{t("All the bragging rights")}</strong></div></div>

      <section className="modes" id="quizzes"><div className="section-heading"><div><div className="eyebrow">{t("PICK YOUR PLAY")}</div><h2>{t("There’s a quiz for your kind of music.")}</h2></div><span>{t("Find your groove. Then prove it.")}</span></div><div className="mode-grid">{MODES.map(({
            id,
            title,
            tag,
            text,
            icon: Icon,
            color,
            footer,
            image
          }) => <button className={`mode-card ${color}`} key={id} onClick={() => openMode(id)}><div className="mode-art"><img src={img(image)} alt="" loading="lazy" /><div className="mode-image-tint" /><span className="mode-icon"><Icon size={24} /></span><span className="mode-count">{t("10 tracks")} <span>↗</span></span><div className={`card-graphic ${id}`} aria-hidden="true">{id === 'artist' ? <Mic2 /> : id === 'playlist' ? <div className="mini-record" /> : <Shuffle />}</div></div><div className="mode-content"><span className="card-tag">{t(tag)}</span><h3>{t(title)}</h3><p>{t(text)}</p><div className="card-footer">{t(footer)}<span><ArrowUpRight size={19} /></span></div></div></button>)}</div></section>

      <section className="wishlist-banner"><div><span className="featured-icon"><Heart size={21} /></span><div><h3>{t("Your favorites deserve an encore.")}</h3><p>{wishlist.length ? t(wishlist.length === 1 ? "{count} saved artist. Turn your wishlist into your next quiz." : "{count} saved artists. Turn your wishlist into your next quiz.", { count: wishlist.length }) : t("Save your favorite artists. Build a quiz that sounds like you.")}</p></div></div><div className="wishlist-banner-actions"><button className="text-button" onClick={openWishlist}>{wishlist.length ? t("Manage wishlist") : t("Find & save artists")} <ArrowUpRight size={16} /></button>{!!wishlist.length && <button className="primary" onClick={() => openMode('wishlist')}><Shuffle size={15} /> {t("Play wishlist mix")}</button>}</div></section>
      <section className="featured"><div><span className="featured-icon"><Sparkles size={21} /></span><div><h3>{t("Feeling nostalgic?")}</h3><p>{t("The songs you grew up with are waiting for their encore.")}</p></div></div><button onClick={() => openMode('playlist', 'Throwback favorites')}>{t("Play the throwback mix")} <ArrowRight size={17} /></button></section>
      <section className="how-preview"><span className="small-vinyl"><Disc3 size={28} /></span><p>{t("No sign-ups. No pressure. Just you and the music.")}</p><button onClick={() => setModal('how')}>{t("New here? Here’s how it works")} <ArrowUpRight size={14} /></button></section>
    </main>}

    {view === 'quiz' && question && <main className="quiz-page container"><div className="quiz-top"><button className="text-button" onClick={() => {
          audio.current?.pause();
          setLeaving(true);
        }}><ChevronLeft size={17} /> {t("Leave quiz")}</button><span>{quizLabel}</span><span className="score-pill"><Trophy size={15} />{t("{score} correct", { score })}</span></div><div className="quiz-progress">{questions.map((_, i) => <span key={i} className={i < answers.length ? answers[i].correct ? 'correct' : 'incorrect' : i === round ? 'current' : ''} />)}</div><div className="quiz-title"><div className="eyebrow">{t("ROUND {round} OF 10", { round: round + 1 })}</div><h1>{t("Sound familiar?")}</h1><p>{t("Give it a listen. What’s the name of this song?")}</p></div><div className="player-card"><div className={`quiz-record ${active ? 'spinning' : ''}`}><div><Music2 size={26} /></div></div><div className="waveform" aria-hidden="true">{Array.from({
            length: 49
          }, (_, i) => <span key={i} className={active ? 'moving' : ''} style={{
            height: `${15 + (i * 37 + 13) % 64}%`,
            animationDelay: `${i % 7 * .12}s`,
            background: i / 49 < elapsed / 10 ? '#e97250' : '#dcd7ce'
          }} />)}</div><div className="player-controls"><button className="volume-button" aria-label={muted ? t("Unmute") : t("Mute")} onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button><button className="play-button" onClick={toggleAudio} disabled={answered.current} aria-label={active ? t("Pause clip") : t("Play 10-second clip")}>{active ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button><span className="time-display">{String(Math.floor(elapsed)).padStart(2, '0')} {t("/ 10s")}</span></div>{audioError ? <p className="audio-error" role="alert">{t(audioError)}</p> : <p className="player-hint">{elapsed >= 10 ? t("Got it? Choose your answer, or replay the clip.") : active ? t("Listen closely. You’ve got this.") : t("Press play to hear your 10-second clue.")}</p>}</div><div className="answer-grid">{question.options.map((option, i) => <AnswerOption key={option.id} option={option} index={i} chosen={answers[round]} correctId={question.id} multiArtist={quizConfig.mode !== 'artist'} onChoose={choose} />)}</div><div className="quiz-bottom" aria-live="polite">{answers[round] ? <span className={answers[round].correct ? 'feedback-correct' : 'feedback-wrong'}>{answers[round].correct ? t("Nice ear! That’s the one.") : t("It was “{song}”.", { song: question.kind === 'game' ? `${question.title} · ${question.artist}` : question.title })} {round === 9 ? t("Your results are coming up…") : t("Next song coming up…")}</span> : <><span>{t("Use keys")} <kbd>1</kbd>–<kbd>4</kbd> {t("to choose an answer")}</span><button className="text-button" onClick={() => choose(null)}>{t("Skip this song")} <ArrowRight size={14} /></button></>}</div></main>}

    {view === 'results' && <main className="results-page container"><div className="result-hero"><span className="result-trophy"><Trophy size={35} /></span><div className="eyebrow">{t("THAT’S A WRAP")}</div><h1>{score >= 8 ? t("You know your music.") : score >= 5 ? t("You’ve got a good ear.") : t("Every listen is a discovery.")}</h1><p>{score >= 8 ? t("Consider those bragging rights officially earned.") : t("The best part? There’s always another song.")}</p><div className="result-score"><strong>{score}<span>/ 10</span></strong><span>{t("songs guessed correctly")}</span></div><div className="result-actions"><button className="primary" onClick={() => openMode(quizConfig.mode, quizConfig.artist || quizConfig.label, quizConfig.genreArtists)}><RotateCcw size={17} /> {t("Play again")}</button><button className="secondary" onClick={home}>{t("Discover more quizzes")} <ArrowUpRight size={17} /></button></div></div><div className="result-list-heading"><h2>{t("Your track record")}</h2><span>{score * 10}{t("% accuracy ·")} {quizLabel}</span></div><div className="result-list">{answers.map((answer, i) => <div className="result-row" key={answer.id}><span className="track-index">{String(i + 1).padStart(2, '0')}</span><img src={answer.artwork} alt="" /><div className="track-info"><strong>{answer.title}</strong><span>{answer.artist}</span>{answer.composer && <small>{t("Music by {composer}", { composer: answer.composer })}</small>}{!answer.correct && <small>{t("Your answer:")} {answer.choice ? `${answer.choice}${answer.kind === 'game' ? ` · ${answer.choiceArtist}` : ''}` : t("Skipped")}</small>}</div><span className={`result-status ${answer.correct ? 'yes' : 'no'}`}>{answer.correct ? <Check size={17} /> : <X size={17} />}<span>{answer.correct ? t("Got it") : answer.choice ? t("Missed it") : t("Skipped")}</span></span><a href={answer.url} target="_blank" rel="noreferrer" className="track-link" aria-label={t("Listen to {song} on Apple Music", { song: answer.title })}><ArrowUpRight size={18} /></a></div>)}</div><p className="attribution">{t("Song previews provided courtesy of iTunes. Discover the full tracks on Apple Music using the links above.")}</p></main>}

    <footer className="footer container"><a className="footer-brand" href="#" onClick={e => {
        e.preventDefault();
        if (view !== 'quiz') home();
      }}>encore.</a><span>{t("A little music. A little competition. A whole lot of fun.")}</span><span>{t("Made for the love of music")} <Music2 size={13} /></span></footer>

    {modal && <div className="modal-backdrop" onClick={e => {
      if (e.target === e.currentTarget && !loading) {
        setModal(null);
        setError('');
      }
    }}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button autoFocus className="modal-close" aria-label={t("Close dialog")} disabled={loading} onClick={() => {
          setModal(null);
          setError('');
        }}><X size={20} /></button>
      {modal === 'setup' && <>
        <span className={`modal-symbol ${mode}`}>{mode === 'artist' ? <Mic2 size={27} /> : mode === 'playlist' ? <ListMusic size={27} /> : mode === 'wishlist' ? <Heart size={27} /> : <Shuffle size={27} />}</span>
        <div className="eyebrow">{t("YOUR NEXT ENCORE")}</div>
        <h2 id="modal-title">{mode === 'artist' ? t("Pick your headliner.") : mode === 'playlist' ? t("Find your frequency.") : mode === 'wishlist' ? t("Your artists. Your mix.") : t("Let chance be the DJ.")}</h2>
        <p>{mode === 'artist' ? t("Search for any artist on iTunes and select a result to start their solo quiz.") : mode === 'playlist' ? t("Pick a collection. Guess the songs. Find your groove.") : mode === 'wishlist' ? t("Ten songs, balanced across your saved artists. Your own little festival lineup.") : t("A little pop, a little rock, a few unexpected favorites. Ready for anything?")}</p>
        {mode === 'artist' && <ArtistSearch selected={selectedArtist} onSelect={artist => {
            setSelectedArtist(artist);
            setError('');
          }} wishlist={wishlist} onToggle={toggleWishlist} disabled={loading} />}
        {mode === 'artist' && wishlistMessage && <p className="wishlist-message" role="status">{t(wishlistMessage)}</p>}
        {mode === 'playlist' && <>
          <div className="genre-options">{Object.keys(GENRES).map((genre, i) => <button disabled={loading} className={selection === genre ? 'selected' : ''} key={genre} onClick={() => selectGenre(genre)}><span className="genre-symbol">{['🎮', '✳', '✦', '♫', 'ϟ', '◉', '↺', '★', '♬', '♭', '☀', '♜', '☼', '⚡', '♡', '✪'][i]}</span><span className="genre-option-copy"><span>{t(genre)}</span><small>{t(genre === GAME_GENRE ? '{count} games' : '{count} artists', { count: GENRES[genre].length })}</small></span>{selection === genre && <Check size={16} />}</button>)}</div>
          <details className="genre-lineup" open key={selection}>
            <summary>{t(selection === GAME_GENRE ? 'Game lineup' : 'Artist lineup')} <span>{t(selection === GAME_GENRE ? '{count} games' : '{count} artists', { count: GENRES[selection].length })}</span></summary>
            <p>{t(selection === GAME_GENRE ? 'Choose a few games or select them all. Guess 10 tracks from their original soundtracks.' : 'Choose a few artists or select them all. Each quiz plays 10 songs from your selection.')}</p>
            <div className="genre-selection-tools">
              <label><input type="checkbox" checked={selectedGenreArtists.size === GENRES[selection].length} ref={element => { if (element) element.indeterminate = selectedGenreArtists.size > 0 && selectedGenreArtists.size < GENRES[selection].length; }} disabled={loading} onChange={event => setSelectedGenreArtists(new Set(event.target.checked ? GENRES[selection] : []))}/>{t(selection === GAME_GENRE ? 'Select all games' : 'Select all artists')}</label>
              <button type="button" disabled={loading || !selectedGenreArtists.size} onClick={() => setSelectedGenreArtists(new Set())}>{t('Clear selection')}</button>
            </div>
            <p className="genre-selection-count" role="status">{t('{selected} of {total} selected', { selected: selectedGenreArtists.size, total: GENRES[selection].length })}</p>
            <ol className="genre-artist-list" aria-label={t(selection === GAME_GENRE ? 'Game lineup' : 'Artist lineup')}>{GENRES[selection].map(name => { const artist = selection === GAME_GENRE ? gameSoundtrack(name) : featuredArtist(name); return <li key={artist.id} className={selectedGenreArtists.has(name) ? 'genre-artist-selected' : ''}>
              <label className="genre-artist-choice"><input type="checkbox" disabled={loading} checked={selectedGenreArtists.has(name)} onChange={() => toggleGenreArtist(name)}/><span>{name}</span></label>
              <button className="genre-solo-button" disabled={loading} aria-label={t('Play solo quiz for {artist}', { artist: name })} onClick={() => artist.kind === 'game' ? openMode('playlist', GAME_GENRE, [artist.name]) : openMode('artist', artist)}><Play size={12}/></button>
              <WishlistButton artist={artist} wishlist={wishlist} onToggle={toggleWishlist} disabled={loading}/>
            </li>; })}</ol>
          </details>
          {wishlistMessage && <p className="wishlist-message" role="status">{t(wishlistMessage)}</p>}
        </>}
        {mode === 'random' && <div className="random-visual"><Disc3 size={75} /><span>{t("GOOD MUSIC.")}<br />{t("NO SPOILERS.")}</span><Sparkles size={27} /></div>}
        {mode === 'wishlist' && <><div className="mix-artists">{wishlist.map(artist => <span key={artist.id}><Mic2 size={13} />{artist.name}</span>)}</div>{!wishlist.length && <p className="wishlist-message">{t("Your wishlist is empty. Save an artist to build your mix.")}</p>}{wishlist.length > 10 && <p className="wishlist-message">{t("Each quiz picks up to 10 artists from your wishlist. Play again for a fresh lineup.")}</p>}<button disabled={loading} className="text-button" onClick={openWishlist}>{t("Edit artist wishlist")} <ArrowUpRight size={14} /></button></>}
        <div className="setup-meta"><span><Disc3 size={15} /> {t("10 songs")}</span><span><Clock3 size={15} /> {t("10-second clips")}</span><span><Headphones size={15} /> {t("Sound on")}</span></div>
        {error && <div className="error-message" role="alert">{t(error)}</div>}
        <button className="primary full-width" onClick={startQuiz} disabled={loading || mode === 'artist' && !selectedArtist || mode === 'wishlist' && !wishlist.length || mode === 'playlist' && !selectedGenreArtists.size}>{loading ? <><LoaderCircle className="spin" size={18} /> {t("Finding your tracks…")}</> : <>{t("Start the quiz")} <ArrowRight size={18} /></>}</button>
        <small className="setup-footnote">{t("No timer on your answer. Take a breath and trust your ears.")}</small>
      </>}
      {modal === 'wishlist' && <>
        <span className="modal-symbol wishlist"><Heart size={27} /></span>
        <div className="eyebrow">{t("YOUR PERSONAL HEADLINERS")}</div>
        <h2 id="modal-title">{t("Your artist wishlist")}</h2>
        <p>{t("Search for artists and tap the heart to save them. Your wishlist stays on this device.")}</p>
        <ArtistSearch selected={null} onSelect={artist => {
            if (artist) artist.kind === 'game' ? openMode('playlist', GAME_GENRE, [artist.name]) : openMode('artist', artist);
          }} wishlist={wishlist} onToggle={toggleWishlist} />
        <div className="wishlist-heading"><h3>{t("Saved artists")}</h3><span>{t("{count} saved", { count: wishlist.length })}</span></div>
        {wishlist.length ? <div className="saved-artists">{wishlist.map(artist => <div className="saved-artist" key={artist.id}><span className="artist-avatar"><Mic2 size={18} /></span><div><strong>{artist.name}</strong><small>{t(artist.genre || "Artist")}</small></div><button className="solo-button" aria-label={t("Play solo quiz for {artist}", { artist: artist.name })} onClick={() => artist.kind === 'game' ? openMode('playlist', GAME_GENRE, [artist.name]) : openMode('artist', artist)}><Play size={14} /><span>{t("Solo quiz")}</span></button><WishlistButton artist={artist} wishlist={wishlist} onToggle={toggleWishlist} /></div>)}</div> : <div className="wishlist-empty"><Heart size={28} /><p>{t("No headliners yet. Find an artist above and tap their heart.")}</p></div>}
        <p className="wishlist-message" role="status" aria-live="polite">{t(wishlistMessage)}</p>
        <button className="primary full-width" disabled={!wishlist.length} onClick={() => openMode('wishlist')}><Shuffle size={17} /> {t("Play wishlist mix")} <ArrowRight size={17} /></button>
        <small className="setup-footnote">{t("10 songs from your saved artists. A fresh mix every time.")}</small>
      </>}
      {modal === 'how' && <><span className="modal-symbol"><Headphones size={26} /></span><div className="eyebrow">{t("A QUICK SOUND CHECK")}</div><h2 id="modal-title">{t("Good music. Simple rules.")}</h2><div className="how-steps">{[[t("Pick your play"), t("Choose an artist, settle into a genre, or let the random mix surprise you.")], [t("Listen for the clue"), t("Hear a 10-second clip. You can pause or replay it whenever you need.")], [t("Name that song"), t("Pick one of four titles. Your answer locks in and the next track starts automatically.")], [t("See your track record"), t("After 10 songs, see your score, review your answers, and discover the full tracks.")]].map(([title, text], i) => <div key={title}><span>{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div></div>)}</div><button className="primary full-width" onClick={() => setModal(null)}>{t("Sounds good")} <Check size={17} /></button></>}
      {modal === 'history' && <><span className="modal-symbol"><Trophy size={27} /></span><div className="eyebrow">{t("YOUR PERSONAL LINER NOTES")}</div><h2 id="modal-title">{t("My activity")}</h2><p>{t("Your recent quizzes, saved on this device.")}</p>{history.length ? <div className="history-list">{history.map(item => <div key={item.id}><div><strong>{item.mode === "artist" ? item.selection : t(item.selection)}</strong><span>{new Date(item.date).toLocaleDateString(language === "ua" ? "uk-UA" : "en-US", {
                    month: 'short',
                    day: 'numeric'
                  })} · {item.mode === 'artist' ? t("Artist quiz") : item.mode === 'playlist' ? t("Playlist quiz") : item.mode === 'wishlist' ? t("Wishlist quiz") : t("Random quiz")}</span></div><b>{item.score}<small>/10</small></b></div>)}</div> : <div className="empty-history"><Disc3 size={48} /><h3>{t("Your first encore is waiting.")}</h3><p>{t("Finish a quiz and your score will appear here.")}</p><button className="primary" onClick={() => {
              setModal(null);
              if (view !== 'quiz') home();
            }}>{t("Let’s make some memories")} <ArrowRight size={16} /></button></div>}</>}
    </section></div>}
    {leaving && <div className="modal-backdrop"><section className="modal leave-modal" role="alertdialog" aria-modal="true" aria-labelledby="leave-title"><span className="modal-symbol"><Pause size={26} /></span><h2 id="leave-title">{t("Leaving so soon?")}</h2><p>{t("Your current quiz progress won’t be saved. You can always come back for another mix.")}</p><button className="primary full-width" onClick={() => setLeaving(false)}>{t("Keep playing")}</button><button className="text-button leave-confirm" onClick={home}>{t("Leave this quiz")}</button></section></div>}
  </div>;
}
createRoot(document.getElementById('root')).render(<LanguageProvider><App /></LanguageProvider>);

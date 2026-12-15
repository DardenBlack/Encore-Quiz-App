import { Check, X } from 'lucide-react';

const placeholder = `${import.meta.env.BASE_URL}album-placeholder.svg`;

export default function AnswerOption({ option, index, chosen, correctTitle, multiArtist, onChoose }) {
  const correct = option.title === correctTitle;
  const selected = option.title === chosen?.choice;
  const state = chosen ? correct ? 'right-answer' : selected ? 'wrong-answer' : 'dim-answer' : '';

  return <button disabled={!!chosen} className={`answer ${multiArtist ? 'answer-with-cover' : ''} ${state}`} onClick={() => onChoose(option.title)}>
    <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
    {multiArtist && <img className="answer-cover" src={option.artwork || placeholder} alt="" width="48" height="48" onError={e => { if (e.currentTarget.getAttribute('src') !== placeholder) e.currentTarget.src = placeholder; }}/>}
    <span className="answer-details"><span className="answer-title">{option.title}</span>{multiArtist && <span className="answer-artist">{option.artist}</span>}</span>
    {chosen && correct ? <Check size={20}/> : chosen && selected ? <X size={20}/> : <span className="answer-number">{index + 1}</span>}
  </button>;
}

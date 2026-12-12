import { useEffect, useMemo } from 'react'
import { ArrowRight, Check, Lightbulb, RotateCcw, X } from 'lucide-react'
import { categoryNames, threads } from '../data/examPrompts'
import { draftKey, matchesSource, phraseKey, phrasingIndex, sources, type SourceFilter } from '../utils/prompts'
import { allSentences } from '../data/topics'
import type { ProgressState, SentenceDeck } from '../types'
import { advanceSentenceDeck, reconcileSentenceDeck } from '../utils/sentenceDeck'
import { applySentenceHint, firstIncorrectPosition, type SentenceTile } from '../utils/sentenceTiles'
import { normalizeAnswer, shuffle, splitIntoTiles } from '../utils/text'
import { usePersistentState } from '../hooks/usePersistentState'
import { DRAFT_PREFIX } from '../utils/storage'
import { OralPractice } from './OralPractice'
import { TopicFilter } from './TopicFilter'

type Props = {
  progress: ProgressState
  recordSentence: (id: string, correct: boolean, independent?: boolean) => void
  recordOral: (id: string, independent: boolean) => void
  saveSentenceDeck: (key: string, deck: SentenceDeck) => void
  selectTopic: (topic: string) => void
}
export function SentenceTrainer({ progress, recordSentence, recordOral, saveSentenceDeck, selectTopic }: Props) {
  const [mode, setMode] = usePersistentState<'oral' | 'builder'>('sentence-mode', 'oral')
  const topic = progress.sentenceTopic
  const [source, setSource] = usePersistentState<SourceFilter>('phrase-source', 'all')
  const [seed, setSeed] = usePersistentState('phrase-seed', 0)
  useEffect(() => { if (!seed) setSeed(1 + Math.floor(Math.random() * 0x7fffffff)) }, [seed, setSeed])
  const scope = phraseKey(topic, source)
  const pool = useMemo(() => allSentences.filter(item => topic === 'all' || item.topicId === topic), [topic])
  const items = useMemo(() => pool.filter(item => matchesSource(item, source)), [pool, source])
  const ids = useMemo(() => items.map(item => item.id), [items])
  const saved = progress.sentenceDecks[scope]
  const initial = useMemo(() => ids.filter(id => (progress.sentenceAttempts[id]?.correct ?? 0) > 0), [ids, progress.sentenceAttempts])
  const deck = useMemo(() => reconcileSentenceDeck(saved, ids, initial), [saved, ids, initial])
  const current = items.find(item => item.id === deck.order[deck.cursor]) ?? items[0]
  useEffect(() => { if (items.length && deck !== saved) saveSentenceDeck(scope, deck) }, [deck, saved, saveSentenceDeck, scope, items.length])
  const filters = <div className="phrase-filters">
    <TopicFilter value={topic} onChange={selectTopic} />
    <label className="study-select">Источник
      <select aria-label="Источник" value={source} onChange={event => setSource(event.target.value as SourceFilter)}>
        {(Object.keys(sources) as SourceFilter[]).map(key => {
          const count = pool.filter(item => matchesSource(item, key)).length
          return <option key={key} value={key} disabled={!count}>{sources[key]} · {count}</option>
        })}
      </select>
    </label>
  </div>
  if (!current) return <main className="screen"><h1>Фразы</h1>{filters}
    <p>В этой теме пока нет вопросов из выбранного источника.</p>
    <button className="secondary-button" onClick={() => { setSource('all'); selectTopic('all') }}>Показать все вопросы</button>
  </main>
  const draftId = draftKey(scope, current.id, deck.cycle)
  const next = () => {
    try {
      localStorage.removeItem(DRAFT_PREFIX + 'sentence:' + draftId)
      localStorage.removeItem(DRAFT_PREFIX + 'oral:' + draftId)
      localStorage.removeItem(DRAFT_PREFIX + 'phrasing:' + draftId)
    } catch { /* storage warning is handled on writes */ }
    saveSentenceDeck(scope, advanceSentenceDeck(deck, ids))
  }
  return <main className="screen trainer-screen sentence-screen">
    <section className="screen-heading"><div><p className="kicker">От опоры к свободному ответу</p><h1>Фразы</h1></div><div className="counter-pill">{deck.cursor + 1} / {items.length} · круг {deck.cycle}</div></section>
    {filters}
    <div className="section-switch">
      <button className={mode === 'oral' ? 'active' : ''} onClick={() => setMode('oral')}>Ответить вслух</button>
      <button className={mode === 'builder' ? 'active' : ''} onClick={() => setMode('builder')}>Собрать из слов</button>
    </div>
    <Phrase key={draftId} id={draftId} current={current} mode={mode} cycle={deck.cycle} seed={seed}
      next={next} recordOral={recordOral} recordSentence={recordSentence} />
  </main>
}

function Phrase({ id, current, mode, cycle, seed, next, recordOral, recordSentence }: {
  id: string; current: typeof allSentences[number]; mode: 'oral' | 'builder'; cycle: number; seed: number
  next: () => void; recordOral: Props['recordOral']; recordSentence: Props['recordSentence']
}) {
  const [offset, setOffset] = usePersistentState('phrasing:' + id, 0)
  const prompt = current.prompt
  const forms = [current.questionLux, ...(prompt?.variants ?? [])]
  const index = phrasingIndex(current, seed, cycle, offset)
  const question = forms[index]
  const source = prompt?.source
  const link = source && source !== 'friend' && source !== 'self' && source !== 'practice' ? threads[source] : null
  return <>
    <div className="phrase-meta">
      <strong>{current.topicTitle}</strong>
      {prompt && <span>{categoryNames[prompt.category]}</span>}
      {link ? <a href={link.url} target="_blank" rel="noreferrer">По отчёту · {link.date}</a>
        : source === 'self' ? <span>Ваш экзамен</span>
        : source === 'friend' ? <span>Экзамен знакомой</span>
        : current.kind === 'verified' ? <span>Мои материалы</span> : <span>Дополнительная практика</span>}
      {current.sample && <span>Ответ-пример</span>}
      {source && current.kind === 'verified' && <span>Ответ из материалов</span>}
    </div>
    {forms.length > 1 && <button className="text-button rephrase" onClick={() => setOffset(n => (n + 1) % forms.length)}>
      <RotateCcw size={16}/> Другая формулировка · {index + 1}/{forms.length}
    </button>}
    {mode === 'oral' ? <OralPractice id={id} question={question} translation={current.answerRu} sample={current.answerLux}
      onComplete={independent => { recordOral(current.id, independent); next() }} /> :
      <SentenceBuilder id={id} current={{ ...current, questionLux: question }} onNext={next}
        onCheck={(correct, independent) => recordSentence(current.id, correct, independent)} />}
    <p className="study-note">Обе тренировки используют один вопрос. Смена формулировки сохраняет ответ и место в круге.</p>
  </>
}

function SentenceBuilder({ id, current, onNext, onCheck }: {
  id: string; current: typeof allSentences[number]; onNext: () => void
  onCheck: (correct: boolean, independent: boolean) => void
}) {
  const initial = () => ({
    available: shuffle(splitIntoTiles(current.answerLux).map((text, id) => ({ id, text }))),
    selected: [] as SentenceTile[], status: 'idle' as 'idle' | 'correct' | 'wrong', hintCount: 0, hadError: false,
  })
  const [draft, setDraft] = usePersistentState('sentence:' + id, initial)
  const { available, selected, status, hintCount, hadError } = draft
  const firstWrong = status === 'wrong' ? firstIncorrectPosition(selected) : -1
  const expected = splitIntoTiles(current.answerLux)
  return <>
    <article className="prompt-card">
      <div className="sentence-question"><span>Вопрос на люксембуржском</span><p lang="lb">{current.questionLux}</p></div>
      <p className="prompt-label">Скажите по-люксембуржски</p><h2>{current.answerRu}</h2>
    </article>
    <section className={'sentence-workspace status-' + status}>
      <div className="sentence-answer" aria-label="Собранное предложение">
        {!selected.length && <span className="placeholder">Нажимайте на слова в нужном порядке…</span>}
        {selected.map((tile, position) => <button type="button" key={tile.id} disabled={status === 'correct'}
          className={status === 'wrong' ? tile.id === position ? 'tile-position-correct' : 'tile-position-wrong' : undefined}
          onClick={() => setDraft({ ...draft, selected: selected.filter(item => item.id !== tile.id), available: [...available, tile], status: 'idle' })}>{tile.text}</button>)}
      </div>
      {status === 'correct' && <div className="feedback success"><Check size={18} />{hintCount || hadError ? 'Исправлено. Повторите фразу вслух без опоры.' : 'Порядок слов верный.'}</div>}
      {status === 'wrong' && <div className="feedback error"><X size={18} />{firstWrong >= 0 ? 'Позиция ' + (firstWrong + 1) + ': «' + selected[firstWrong].text + '» → «' + expected[firstWrong] + '».' : 'Проверьте порядок слов.'}</div>}
    </section>
    <div className="tile-bank" aria-label="Доступные слова">
      {available.map(tile => <button key={tile.id} onClick={() => setDraft({ ...draft, available: available.filter(item => item.id !== tile.id), selected: [...selected, tile], status: 'idle' })}>{tile.text}</button>)}
    </div>
    {status === 'correct' ? <button className="primary-button wide" onClick={onNext}>Следующая <ArrowRight size={18} /></button> :
      <div className="builder-actions">
        <button className="text-button" onClick={() => setDraft({ ...initial(), hadError, hintCount })}><RotateCcw size={17} />Сбросить</button>
        <button className="text-button" onClick={() => {
          const result = applySentenceHint(selected, available)
          if (result.correctedPosition >= 0) setDraft({ ...draft, selected: result.selected, available: result.available, hintCount: hintCount + 1, status: 'idle' })
        }}><Lightbulb size={17} />Подсказка{hintCount ? ' · ' + hintCount : ''}</button>
        <button className="primary-button" disabled={status === 'wrong' || available.length > 0 || !selected.length} onClick={() => {
          const correct = normalizeAnswer(selected.map(tile => tile.text).join(' ')) === normalizeAnswer(current.answerLux)
          setDraft({ ...draft, status: correct ? 'correct' : 'wrong', hadError: hadError || !correct })
          if (!hadError || correct) onCheck(correct, correct && !hintCount && !hadError)
        }}>Проверить</button>
      </div>}
  </>
}

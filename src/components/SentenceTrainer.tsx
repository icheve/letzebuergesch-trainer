import { useEffect, useMemo } from 'react'
import { ArrowRight, Check, Lightbulb, RotateCcw, X } from 'lucide-react'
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
  const items = useMemo(() => allSentences.filter(item => topic === 'all' || item.topicId === topic), [topic])
  const ids = useMemo(() => items.map(item => item.id), [items])
  const saved = progress.sentenceDecks[topic]
  const initial = useMemo(() => ids.filter(id => (progress.sentenceAttempts[id]?.correct ?? 0) > 0), [ids, progress.sentenceAttempts])
  const deck = useMemo(() => reconcileSentenceDeck(saved, ids, initial), [saved, ids, initial])
  const current = items.find(item => item.id === deck.order[deck.cursor]) ?? items[0]
  useEffect(() => { if (deck !== saved) saveSentenceDeck(topic, deck) }, [deck, saved, saveSentenceDeck, topic])
  if (!current) return <main className="screen">В этой теме пока нет фраз.</main>
  const draftId = topic + ':' + current.id + ':' + deck.cycle
  const next = () => {
    try {
      localStorage.removeItem(DRAFT_PREFIX + 'sentence:' + draftId)
      localStorage.removeItem(DRAFT_PREFIX + 'oral:' + draftId)
    } catch { /* storage warning is handled on writes */ }
    saveSentenceDeck(topic, advanceSentenceDeck(deck, ids))
  }
  return <main className="screen trainer-screen sentence-screen">
    <section className="screen-heading"><div><p className="kicker">От опоры к свободному ответу</p><h1>Фразы</h1></div><div className="counter-pill">{deck.cursor + 1} / {items.length} · круг {deck.cycle}</div></section>
    <TopicFilter value={topic} onChange={selectTopic} />
    <div className="section-switch">
      <button className={mode === 'oral' ? 'active' : ''} onClick={() => setMode('oral')}>Ответить вслух</button>
      <button className={mode === 'builder' ? 'active' : ''} onClick={() => setMode('builder')}>Собрать из слов</button>
    </div>
    <p className="study-note">{current.topicTitle} · Незаконченный ответ сохраняется на устройстве. Фразы не повторяются до конца круга.</p>
    {mode === 'oral' ? <OralPractice key={draftId} id={draftId} question={current.questionLux} translation={current.answerRu} sample={current.answerLux} onComplete={independent => { recordOral(current.id, independent); next() }} /> :
      <SentenceBuilder key={draftId} id={draftId} current={current} onNext={next} onCheck={(correct, independent) => recordSentence(current.id, correct, independent)} />}
  </main>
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

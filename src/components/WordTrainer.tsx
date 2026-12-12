import { useEffect, useMemo, useState } from 'react'
import { allVocabulary, vocabularyTopicOptions } from '../data/topics'
import type { ProgressState, Rating, VocabularySkill } from '../types'
import { usePersistentState } from '../hooks/usePersistentState'
import { DAILY_NEW_WORDS, suggestedSkill, vocabularyQueue } from '../utils/studyQueue'
import { vocabularyChoices } from '../utils/vocabulary'
import { scheduleReview, schedulesFor, skills } from '../utils/srs'
import type { SkillSchedule } from '../types'
import { DRAFT_PREFIX } from '../utils/storage'
import { AudioButton } from './AudioButton'
import { TopicFilter } from './TopicFilter'

type Card = typeof allVocabulary[number]
const skillNames: Record<VocabularySkill, string> = {
  production: 'Сказать по-люксембуржски',
  meaning: 'Вспомнить значение',
  listening: 'Понять на слух',
}
type Review = (id: string, rating: Rating, meta?: { skill: VocabularySkill; assisted: boolean; extra: boolean }) => void

export function WordExercise({ card, skill, isNew, extra, onIntroduce, onAnswer, schedule }: {
  schedule?: SkillSchedule
  card: Card; skill: VocabularySkill; isNew: boolean; extra: boolean
  onIntroduce: () => void; onAnswer: (rating: Rating, assisted: boolean) => void
}) {
  const [draft, setDraft] = usePersistentState('word:' + card.id + ':' + skill, {
    revealed: false, assisted: false, choices: false,
  })
  const choices = useMemo(() => vocabularyChoices(card, skill === 'production' ? 'cloze' : 'meaning', allVocabulary), [card, skill])
  const forecast = (grade: Rating) => {
    if (!schedule || extra) return null
    const next = new Date(scheduleReview(schedule,grade).dueAt)
    return <small>{next.toLocaleString('ru-RU', {day:'numeric', month:'short',hour:'2-digit',minute:'2-digit'})}</small>
  }
  const done = (rating: Rating) => {
    onAnswer(draft.assisted ? 'again' : rating, draft.assisted)
    try { localStorage.removeItem(DRAFT_PREFIX + 'word:' + card.id + ':' + skill) } catch { /* warning handled on write */ }
  }

  return <article className="vocabulary-practice-card recall-card">
    <p className="kicker">{isNew ? 'Новое слово · знакомство' : skillNames[skill]}</p>
    <p className="study-note">{extra ? 'Дополнительная практика не меняет срок повторения.' : 'Сначала попытайтесь вспомнить без вариантов.'}</p>
    {isNew || draft.revealed ? <>
      <h2 lang="lb">{card.luxembourgish}</h2>
      <p className="vocabulary-translation">{card.russian}</p>
      <div className="lod-audio-row">
        <AudioButton text={card.luxembourgish} audioUrl={card.lodCachedAudioUrl} fallbackAudioUrl={card.lodAudioUrl} />
        <a href={'https://lod.lu/artikel/' + card.lodId} target="_blank" rel="noreferrer">Статья LOD</a>
      </div>
      <div className="vocabulary-example"><strong>В контексте</strong><p lang="lb">{card.sentenceLux}</p><small>{card.sentenceRu}</small></div>
    </> : <div className="vocabulary-prompt">
      {skill === 'production' && <><h2>{card.russian}</h2><p>Произнесите слово вслух. Записывать или печатать не нужно.</p></>}
      {skill === 'meaning' && <><h2 lang="lb">{card.luxembourgish}</h2><p>Назовите значение своими словами.</p></>}
      {skill === 'listening' && <><AudioButton text="слово для проверки" label="Послушать слово" audioUrl={card.lodCachedAudioUrl} fallbackAudioUrl={card.lodAudioUrl} /><p>Какое значение у услышанного слова?</p></>}
    </div>}
    {isNew ? <>
      <p className="study-note">Через 10 минут — «{skillNames[skill]}». Остальные навыки подключатся в следующие два дня.</p>
      <button className="primary-button wide" onClick={onIntroduce}>Познакомился — дальше</button>
    </> : draft.revealed ? <>
      <p className="study-note">Самооценка: получилось ли вспомнить до открытия образца?</p>
      {draft.assisted ? <button className="primary-button wide" onClick={() => done('again')}>Была подсказка — закрепить позже</button> :
        <div className="recall-ratings">
          <button className="secondary-button" onClick={() => done('again')}>Не вспомнил{forecast('again')}</button>
          <button className="secondary-button" onClick={() => done('hard')}>С трудом{forecast('hard')}</button>
          <button className="primary-button" onClick={() => done('good')}>Вспомнил сам{forecast('good')}</button>
          <button className="secondary-button" onClick={() => done('easy')}>Легко{forecast('easy')}</button>
        </div>}
    </> : <>
      <button className="primary-button wide" onClick={() => setDraft({ ...draft, revealed: true })}>Сравнить с образцом</button>
      <button className="text-button centered" onClick={() => setDraft({ ...draft, assisted: true, choices: true })}>Нужны варианты — подсказка</button>
      {draft.choices && <div className="vocabulary-choice-grid" aria-label="Подсказки">
        {choices.map(choice => <button key={choice} onClick={() => setDraft({ ...draft, revealed: true, assisted: true })}>{choice}</button>)}
      </div>}
    </>}
  </article>
}

export function WordTrainer({ progress, reviewCard, introduceWord }: {
  progress: ProgressState; reviewCard: Review; introduceWord: (id: string, first: VocabularySkill) => void
}) {
  const [topic, setTopic] = usePersistentState('word-topic', 'all')
  const [preferred, setPreferred] = usePersistentState<'auto' | VocabularySkill>('word-skill', 'auto')
  const [extra, setExtra] = useState(false)
  const [extraIndex, setExtraIndex] = useState(0)
  const [completed, setCompleted] = useState(0)
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 15000); return () => window.clearInterval(timer) }, [])
  const queue = vocabularyQueue(progress, topic, now, preferred)
  const extraPool = allVocabulary.filter(card => (topic === 'all' || card.topicId === topic) && progress.reviews[card.id])
  const card = extra ? extraPool[extraIndex % extraPool.length] : queue.cards[0]
  const skill = card ? preferred === 'auto' ? (!extra && queue.tasks[0]?.skill) || suggestedSkill(progress, card.id) : preferred : 'production'
  const schedules = card && schedulesFor(progress, card.id)
  return <main className="screen trainer-screen vocabulary-screen">
    <section className="screen-heading"><div><p className="kicker">FSRS · три навыка</p><h1>Лексика</h1></div><span>{completed} за сессию</span></section>
    <TopicFilter value={topic} onChange={value => { setTopic(value); setExtra(false) }} options={vocabularyTopicOptions} />
    <label className="study-select">Навык
      <select value={preferred} onChange={event => setPreferred(event.target.value as typeof preferred)}>
        <option value="auto">Чередовать навыки</option>
        {Object.entries(skillNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
    <p className="study-note">К повторению: {queue.due} · Новых сегодня: {queue.introducedToday}/{DAILY_NEW_WORDS}</p>
    {schedules && <details className="study-detail"><summary>Расписание этого слова</summary>
      {skills.map(key => <p key={key}>{skillNames[key]} · {new Date(schedules[key].dueAt).toLocaleString('ru-RU',{day:'numeric', month:'short',hour:'2-digit',minute:'2-digit'})}</p>)}
    </details>}
    {extra && <button className="text-button" onClick={() => setExtra(false)}>Вернуться к расписанию</button>}
    {card ? <WordExercise key={card.id + ':' + skill + ':' + (extra ? 'extra' + extraIndex : schedules?.[skill]?.dueAt ?? 'new')}
      card={card} skill={skill} schedule={schedules?.[skill]} isNew={!progress.reviews[card.id]} extra={extra}
      onIntroduce={() => { introduceWord(card.id,skill); setNow(Date.now()); setCompleted(value => value + 1) }}
      onAnswer={(rating, assisted) => { reviewCard(card.id, rating, { skill, assisted, extra }); setExtraIndex(value => value + 1); setNow(Date.now()); setCompleted(value => value + 1) }}
    /> : <section className="empty-state">
      <h2>На сейчас всё</h2>
      <p>На выбранном фильтре сейчас нет заданий. Лимит новых слов общий для всех тем.</p>
      {(topic !== 'all' || preferred !== 'auto') && <button className="text-button" onClick={() => {setTopic('all');setPreferred('auto')}}>Все темы и навыки</button>}
      {Number.isFinite(queue.nextAt) && <p>Ближайшее повторение: {new Date(queue.nextAt).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.</p>}
      {extraPool.length > 0 && <button className="secondary-button" onClick={() => { setExtra(true); setExtraIndex(0) }}>Дополнительная практика без изменения интервалов</button>}
    </section>}
  </main>
}

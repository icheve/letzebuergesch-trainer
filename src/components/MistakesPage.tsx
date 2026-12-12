import { useState } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { allSentences, allVocabulary } from '../data/topics'
import { grammarLessons } from '../data/grammarLessons'
import { transferItems } from '../utils/transfer'
import { activeMistakes } from '../utils/mistakes'
import { schedulesFor, skills, skillNames } from '../utils/srs'
import type { Mistake, ProgressState, VocabularySkill } from '../types'
import type { useProgress } from '../hooks/useProgress'
import { WordExercise } from './WordTrainer'
import { usePersistentState } from '../hooks/usePersistentState'

const labels = { ...skillNames, order: 'Порядок слов', oral: 'Устный ответ', grammar: 'Грамматика', transfer: 'Применение правила' }
const keyOf = (item: Mistake) => item.kind + ':' + item.source
const when = (at: number) => new Date(at).toLocaleString('ru-RU', {day:'numeric', month:'short',hour:'2-digit',minute:'2-digit'})

function material(item: Mistake) {
  const skill = skills.find(key => item.kind === key)
  const word = skill && allVocabulary.find(card => card.id === item.source)
  const transfer = item.kind === 'transfer' && transferItems.find(entry => entry.id === item.source)
  const lesson = transfer ? transfer.lesson : grammarLessons.find(l => l.exercises.some(e => e.id === item.source))
  const exercise = lesson?.exercises.find(e => e.id === item.source)
  const sentence = transfer ? transfer.sentence : allSentences.find(s => s.id === item.source)
  const sample = exercise?.solutionLux ?? exercise?.answerLux ?? sentence?.answerLux ?? ''
  return {
    word, skill, sample, label: lesson?.title ?? labels[item.kind],
    topic: word?.topicTitle ?? sentence?.topicTitle ?? 'Урок ' + lesson?.number,
    prompt: exercise?.promptRu ?? (item.kind === 'order' ? sentence?.answerRu : sentence?.questionLux),
    cloze: exercise?.promptLux,
    hint: lesson?.patterns[0] ?? (item.kind === 'order' ? 'Проверьте позицию глагола и подлежащего.' : sentence?.answerRu),
    explanation: exercise?.explanation ?? lesson?.rule,
  }
}

function Retry({item, finish}: {item:Mistake; finish:(success:boolean)=>void}) {
  const task = material(item)
  const [level,setLevel] = usePersistentState('retry:' + keyOf(item) + ':' + item.dueAt, 0)
  const revealed = level >= 3
  return <section className="recall-card">
    <p className="kicker">{task.label}</p>
    <h2>{task.prompt}</h2>
    {task.cloze && <p lang="lb">{task.cloze}</p>}
    <p className="study-note">Ответьте вслух. После подсказки задание вернётся для самостоятельной проверки.</p>
    {level >= 1 && level !== 3 && <p>{task.hint}</p>}
    {level >= 2 && level !== 3 && <p lang="lb">{task.sample.split(' ').slice(0,2).join(' ')}…</p>}
    {revealed ? <>
      <p className="oral-sample" lang="lb">{task.sample}</p>
      <p>{task.explanation}</p>
      <div className="recall-ratings">
        <button className="secondary-button" onClick={()=>finish(false)}>Повторить через 10 минут</button>
        {level === 3 && <button className="primary-button" onClick={()=>finish(true)}>Получилось без подсказок</button>}
      </div>
    </> : <>
      <button className="primary-button wide" onClick={()=>setLevel(level ? 4 : 3)}>Сравнить с образцом</button>
      {level < 2 && <button className="text-button centered" onClick={()=>setLevel(level+1)}>{level ? 'Показать начало фразы' : 'Подсказка'}</button>}
    </>}
  </section>
}

export function MistakesPage({ progress, reviewCard, recordMistake, onBack, now }: {
  progress: ProgressState; now: number; onBack:()=>void
  reviewCard: ReturnType<typeof useProgress>['reviewCard']
  recordMistake: ReturnType<typeof useProgress>['recordMistake']
}) {
  const [selected, setSelected] = useState('')
  const [feedback, setFeedback] = useState('')
  const [filter, setFilter] = useState('Все')
  const active = activeMistakes(progress)
  const due = active.filter(item=>item.dueAt <= now)
  const item = due.find(entry=>keyOf(entry) === selected)
  const groups = [...new Set(active.map(entry=>material(entry).label))]
  const current = groups.includes(filter) ? filter : 'Все'
  const visible = active.filter(entry=>current==='Все'||material(entry).label===current)
  const dueVisible = visible.filter(entry=>entry.dueAt<=now)
  const choose = (entry:Mistake) => { setSelected(keyOf(entry)); setFeedback(''); window.scrollTo(0,0) }
  const done = (success:boolean) => {
    setFeedback(success ? item?.streak ? 'Две успешные проверки. Задание закреплено.' : 'Первая проверка пройдена. Осталась ещё одна.' : 'Задание вернётся через 10 минут.')
    setSelected('')
  }
  const task = item && material(item)
  return <main className="screen">
    <button className="back-button" onClick={item ? ()=>setSelected('') : onBack}><ArrowLeft size={17}/>{item ? 'К списку' : 'На главную'}</button>
    <section className="screen-heading"><div><p className="kicker">Личная практика</p><h1>Мои ошибки</h1></div></section>
    {item && task ? task.word && task.skill ?
      <WordExercise key={keyOf(item)} card={task.word} skill={task.skill} schedule={schedulesFor(progress,item.source)?.[task.skill]}
        extra={false} isNew={false} onIntroduce={()=>{}} onAnswer={(rating,assisted)=>{
          reviewCard(item.source,rating,{skill:item.kind as VocabularySkill,assisted,extra:false})
          done(rating!=='again'&&!assisted)
        }}/> :
      <Retry key={keyOf(item)} item={item} finish={success=>{recordMistake(item.kind,item.source,success);done(success)}}/> :
    <>
      {feedback && <p className="practice-feedback" role="status">{feedback}</p>}
      <p className="study-note">В работе {active.length} · Закреплено {Object.keys(progress.mistakes).length-active.length}</p>
      <p>Сюда попадают ошибки и ответы с опорой. Две успешные проверки по расписанию снимают задание с повторения ошибок. Карточка слова остаётся в FSRS.</p>
      {dueVisible.length > 0 && <button className="primary-button wide" onClick={()=>choose(dueVisible[0])}>Разобрать сейчас · {dueVisible.length}</button>}
      {!active.length && <div className="empty-state">Пока всё разобрано. Новые ошибки появятся здесь после тренировки.</div>}
      {groups.length > 1 && <label className="study-select">Навык или правило<select value={current} onChange={event=>setFilter(event.target.value)}>{['Все',...groups].map(group=><option key={group}>{group}</option>)}</select></label>}
      <div className="goal-list">{visible.map(entry=>{
        const info = material(entry)
        const ready = entry.dueAt <= now
        return <button key={keyOf(entry)} className="mistake-row" disabled={!ready} onClick={()=>choose(entry)}>
          <span><strong>{info.label}</strong>
          <small>{info.word ? entry.kind === 'listening' ? info.topic : entry.kind === 'meaning' ? info.word.luxembourgish : info.word.russian : info.prompt}</small>
          <small>Ошибок {entry.count} · Закрепление {entry.streak}/2</small>
          <small>{ready ? 'Пора повторить' : 'Следующая проверка ' + when(entry.dueAt)}</small></span>
          {ready && <ChevronRight size={18}/>}
        </button>
      })}</div>
    </>}
  </main>
}

import { useEffect } from 'react'
import type { ProgressState } from '../types'
import { usePersistentState } from '../hooks/usePersistentState'
import { dayKey } from '../utils/studyQueue'
import { transferItems, transferQueue } from '../utils/transfer'
import { OralPractice } from './OralPractice'

export function MixedPractice({ progress, recordTransfer, onBack }: {
  progress: ProgressState; recordTransfer: (id: string, correct: boolean) => void; onBack: () => void
}) {
  const today = dayKey()
  const [session, setSession] = usePersistentState('transfer:' + today, () => ({ ids: transferQueue(progress).map(item => item.id), cursor: 0 }))
  const current = transferItems.find(item => item.id === session.ids[session.cursor])
  useEffect(() => {
    if (session.ids.length) setSession(session)
  }, [session,setSession])
  return <main className="screen">
    <button className="back-button" onClick={onBack}>Назад</button>
    <h1>Правила в новых контекстах</h1>
    <p className="study-note">До трёх разных изученных правил за день. Фразы взяты из ваших тем и отличаются от упражнений самого урока. Название правила и напоминание откроются после ответа.</p>
    {current ? <OralPractice key={current.id + today} id={'transfer:' + today + ':' + current.id}
      question={current.sentence.questionLux} translation={current.sentence.answerRu} sample={current.sentence.answerLux}
      explanation={current.lesson.title + ': ' + current.lesson.rule}
      onComplete={correct => { recordTransfer(current.id, correct); setSession({ ...session, cursor: session.cursor + 1 }) }} /> :
      <section className="empty-state"><h2>{session.ids.length ? 'Смешанная практика на сегодня завершена' : 'Сначала пройдите урок грамматики'}</h2><p>Ошибочная конструкция вернётся не раньше завтра, удачная — через неделю. Самооценка этих ответов хранится отдельно от результатов уроков.</p><button className="primary-button" onClick={onBack}>К занятиям</button></section>}
  </main>
}

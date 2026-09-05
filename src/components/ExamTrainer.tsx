import { verifiedSentences } from '../data/topics'
import type { ProgressState } from '../types'
import { usePersistentState } from '../hooks/usePersistentState'
import { shuffle } from '../utils/text'
import { OralPractice } from './OralPractice'
import { TopicFilter } from './TopicFilter'

export function ExamTrainer({ rateExam }: {
  progress: ProgressState; rateExam: (id: string, rating: 'hard' | 'good' | 'easy') => void
}) {
  const [session, setSession] = usePersistentState('exam-session', () => ({
    topic: 'all', order: shuffle(verifiedSentences.map(item => item.id)), position: 0, cycle: 1,
  }))
  const current = verifiedSentences.find(item => item.id === session.order[session.position])
  return <main className="screen trainer-screen">
    <h1>Устные темы</h1>
    <p>Самостоятельный ответ и повтор после разбора. Это не автоматическая оценка экзамена.</p>
    <TopicFilter value={session.topic} onChange={topic => setSession({ topic, order: shuffle(verifiedSentences.filter(item => topic === 'all' || item.topicId === topic).map(item => item.id)), position: 0, cycle: session.cycle + 1 })} />
    {current && <OralPractice key={current.id + ':' + session.cycle} id={'exam:' + current.id + ':' + session.cycle} question={current.questionLux} translation={current.answerRu} sample={current.answerLux} onComplete={independent => {
      rateExam(current.id, independent ? 'good' : 'hard')
      setSession(session.position + 1 < session.order.length ? { ...session, position: session.position + 1 } : { ...session, position: 0, order: shuffle(session.order), cycle: session.cycle + 1 })
    }} />}
  </main>
}

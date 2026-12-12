import { usePersistentState } from '../hooks/usePersistentState'
import { Shirt, ShoppingCart, HeartPulse, TramFront, BriefcaseBusiness, UserRound, Music, Palette, Plane, Users, SunSnow, BookOpen, ChevronDown, ChevronUp, Clock3, CookingPot, Dumbbell, Gift, Home, Images, Languages, MapPin, MessageSquareText, MonitorSmartphone, Volleyball } from 'lucide-react'
import { analogueSentences, topics } from '../data/topics'
import type { PicturePracticeMode, ProgressState, Topic } from '../types'
import { PictureTrainer } from './PictureTrainer'

const icons = {
  home: Home,
  languages: Languages,
  housing: MapPin,
  media: MonitorSmartphone,
  leisure: Volleyball,
  sport: Dumbbell,
  gift: Gift,
  cooking: CookingPot,
  clothes: Shirt,
  housework: ShoppingCart,
  health: HeartPulse,
  transport: TramFront,
  work: BriefcaseBusiness,
  reading: BookOpen,
  personal: UserRound,
  music: Music,
  hobbies: Palette,
  travel: Plane,
  family: Users,
  seasons: SunSnow,
}
const sources: Record<string, string> = {
  homeland: 'okHEEMECHTSLAND.pdf',
  languages: 'Sproochen.pdf',
  housing: 'Wunnuert (2).pdf',
  media: 'Luxembourgish.one · Medien',
  leisure: 'Luxembourgish.one · Fräizäit',
  sport: 'Luxembourgish.one · Sport',
  gifts: 'Luxembourgish.one · Kaddoen',
  cooking: 'Luxembourgish.one · Kachen',
}

type StartTopic = (id: string, mode: 'words' | 'sentences') => void

function TopicCard({ topic, progress, expanded, onToggle, onStart }: {
  onStart: StartTopic
  topic: Topic
  progress: ProgressState
  expanded: boolean
  onToggle: () => void
}) {
  const Icon = icons[topic.icon]
  const trained = topic.sentences.filter((item) => progress.oralAttempts[item.id] || progress.sentenceAttempts[item.id]?.correct || progress.examRatings[item.id]).length
  const words = topic.vocabulary.filter((item) => progress.reviews[item.id]?.repetitions).length
  const percent = Math.round((trained + words) / (topic.sentences.length + topic.vocabulary.length) * 100)

  return (
    <article className={`topic-card topic-${topic.color} ${expanded ? 'expanded' : ''}`}>
      <button type="button" className="topic-card-main" onClick={onToggle} aria-expanded={expanded}>
        <span className="topic-card-icon"><Icon size={24} /></span>
        <span className="topic-card-copy">
          <small>{topic.eyebrow}</small>
          <strong>{topic.titleRu}</strong>
          <span>{topic.titleLux}</span>
        </span>
        <span className="topic-percent"><strong>{percent}%</strong>{expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
      </button>
      <div className="topic-meter"><span style={{ width: `${percent}%` }} /></div>
      {expanded && (
        <div className="topic-details">
          <div className="topic-stats">
            <span><BookOpen size={18} /><strong>{topic.vocabulary.length}</strong><small>лексем</small></span>
            <span><MessageSquareText size={18} /><strong>{topic.sentences.length}</strong><small>ответов</small></span>
            <span><Clock3 size={18} /><strong>{topic.sentences.filter((item) => item.section === 'past').length}</strong><small>в прошлом</small></span>
          </div>
          <div className="topic-section-list">
            <div><span>Основные вопросы</span><strong>{topic.sentences.filter((item) => item.section === 'main').length}</strong></div>
            <div><span>Прошедшее время</span><strong>{topic.sentences.filter((item) => item.section === 'past').length}</strong></div>
            <div><span>Уточнения экзаменатора</span><strong>{topic.sentences.filter((item) => item.section === 'followup').length}</strong></div>
          </div>
          <div className="recall-ratings">
            <button type="button" className="primary-button" onClick={() => onStart(topic.id, 'sentences')}>Фразы по теме</button>
            <button type="button" className="secondary-button" onClick={() => onStart(topic.id, 'words')}>Лексика по теме</button>
          </div>
          <p className="source-note">Источник: <span>{sources[topic.id] ?? 'Luxembourgish.one · ' + topic.titleLux}</span></p>
        </div>
      )}
    </article>
  )
}

export function TopicsPage({
  progress,
  completePicturePractice,
  onStart,
}: {
  onStart: StartTopic
  progress: ProgressState
  completePicturePractice: (pictureId: string, mode: PicturePracticeMode, coverage: number) => void
}) {
  const [expanded, setExpanded] = usePersistentState('topic-expanded', 'homeland')
  const [section, setSection] = usePersistentState<'oral' | 'pictures'>('topic-section', 'oral')
  const totalSentences = topics.reduce((sum, topic) => sum + topic.sentences.length, 0)
  const totalWords = topics.reduce((sum, topic) => sum + topic.vocabulary.length, 0)

  return (
    <main className="screen topics-screen">
      <section className="screen-heading">
        <div><p className="kicker">Подготовка устного ответа</p><h1>Темы</h1></div>
        <div className="counter-pill">{section === 'oral' ? `${topics.length} тем` : '5 картинок'}</div>
      </section>
      <div className="section-switch" role="tablist" aria-label="Раздел тем">
        <button type="button" className={section === 'oral' ? 'active' : ''} onClick={() => setSection('oral')}><MessageSquareText size={18} /> Устные темы</button>
        <button type="button" className={section === 'pictures' ? 'active' : ''} onClick={() => setSection('pictures')}><Images size={18} /> Картинки</button>
      </div>
      {section === 'oral' ? (
        <>
          <p className="topics-intro">Персональные ответы — <strong>{totalSentences}</strong>, слова по темам — <strong>{totalWords}</strong>, дополнительные фразы — <strong>{analogueSentences.length}</strong>. Выберите тему, чтобы начать тренировку.</p>
          <div className="topics-list">
            {topics.map((topic) => (
              <TopicCard
                key={topic.id}
                topic={topic}
                onStart={onStart}
                progress={progress}
                expanded={expanded === topic.id}
                onToggle={() => setExpanded((value) => value === topic.id ? '' : topic.id)}
              />
            ))}
          </div>
          <aside className="content-note">
            <BookOpen size={21} />
            <div><strong>Персональные формулировки</strong><p>Упражнения основаны на Ваших готовых ответах из PDF и OneNote. Дополнительные аналоги добавляются отдельно и не заменяют персональный материал.</p></div>
          </aside>
        </>
      ) : (
        <PictureTrainer progress={progress.picturePractice} onComplete={completePicturePractice} />
      )}
    </main>
  )
}

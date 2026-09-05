import { ArrowRight, BookOpenText, CalendarDays, Check, Flame, GraduationCap, Layers3, Smartphone, Sparkles } from 'lucide-react'
import { grammarLessons } from '../data/grammarLessons'
import { allSentences, allVocabulary, topics } from '../data/topics'
import type { DailyActivity, ProgressState } from '../types'
import type { NavigationTarget } from '../App'
import { dayKey, delayedRecallStats, vocabularyQueue } from '../utils/studyQueue'
import { grammarMastered } from '../utils/grammar'

const EXAM_DATE = new Date(2026, 9, 28, 9, 0, 0)

function daysToExam() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(EXAM_DATE)
  target.setHours(0, 0, 0, 0)
  return Math.max(0, Math.ceil((target.getTime() - today.getTime()) / 86_400_000))
}

function dateKey(date: Date) {
  return date.toLocaleDateString('sv-SE')
}

function calculateStreak(activity: DailyActivity[]) {
  const active = new Set(activity.filter((day) => day.words + day.sentences + day.exam + day.grammar + day.listening > 0).map((day) => day.date))
  const cursor = new Date()
  if (!active.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (active.has(dateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function GoalRow({ icon: Icon, label, current, target, onClick }: {
  icon: typeof Layers3
  label: string
  current: number
  target: number
  onClick: () => void
}) {
  const complete = current >= target
  return (
    <button type="button" className={`goal-row ${complete ? 'complete' : ''}`} onClick={onClick}>
      <span className="goal-icon">{complete ? <Check size={20} /> : <Icon size={20} />}</span>
      <span className="goal-copy"><strong>{label}</strong><small>{Math.min(current, target)} из {target}</small></span>
      <span className="goal-track"><i style={{ width: `${Math.min(100, current / target * 100)}%` }} /></span>
      <ArrowRight size={18} />
    </button>
  )
}

export function Dashboard({
  progress,
  today,
  onNavigate,
  canInstall,
  installed,
  onInstall,
}: {
  progress: ProgressState
  today: DailyActivity
  onNavigate: (tab: NavigationTarget) => void
  canInstall: boolean
  installed: boolean
  onInstall: () => void
}) {
  const retention = delayedRecallStats(progress)
  const queue = vocabularyQueue(progress)
  const masteredGrammar = grammarLessons.filter(lesson => grammarMastered(progress.grammarLessons[lesson.id])).length
  const dueGrammar = grammarLessons.filter(lesson => progress.grammarLessons[lesson.id]?.dueAt <= Date.now()).length
  const oralToday = Object.values(progress.oralAttempts).filter(item => dayKey(item.lastAt) === dayKey()).length
  const picturesToday = Object.values(progress.picturePractice).filter(item => dayKey(item.lastCompletedAt) === dayKey()).length
  const mixedToday = Object.values(progress.transferAttempts).filter(item => dayKey(item.lastAt) === dayKey()).length
  const streak = calculateStreak(progress.activity)
  const days = daysToExam()
  const wordTarget = Math.max(1, Math.min(10, today.words + queue.cards.length))
  const doneToday = Number(!queue.cards.length || today.words >= wordTarget) + Number(today.grammar > 0) + Number(oralToday > 0) + Number(picturesToday > 0) + Number(today.listening > 0) + Number(mixedToday > 0)

  return (
    <main className="screen dashboard">
      <header className="home-header">
        <div className="brand-mark"><span>L</span></div>
        <div className="brand-copy"><strong>Lëtzebuergesch</strong><small>Äert Zil · 28. Oktober</small></div>
        <div className="streak-badge"><Flame size={17} fill="currentColor" /><strong>{streak}</strong></div>
      </header>

      <section className="countdown-card">
        <div className="countdown-content">
          <p><CalendarDays size={16} /> До экзамена</p>
          <div className="day-count"><strong>{days}</strong><span>{days === 1 ? 'день' : days < 5 ? 'дня' : 'дней'}</span></div>
          <p className="countdown-note">28 октября 2026</p>
        </div>
        <div className="readiness-ring" style={{ '--progress': `${(retention.percent ?? 0) * 3.6}deg` } as React.CSSProperties}>
          <div><strong>{retention.percent === null ? '—' : retention.percent + '%'}</strong><span>вспомнил спустя<br />7+ дней</span></div>
        </div>
        <div className="lux-stripe" aria-hidden="true"><i /><i /><i /></div>
      </section>

      <p className="study-note">Это не процент готовности к экзамену. Показатель отражает самостоятельное вспоминание после перерыва не менее 7 дней: {retention.correct}/{retention.total} плановых попыток за последние 30 дней, по самооценке. {retention.total < 10 ? 'Данных пока мало.' : ''}</p>
      <section className="skill-summary recall-card">
        <h2>Навыки отдельно</h2>
        {([['production', 'Сказать'], ['meaning', 'Понять значение'], ['listening', 'Понять на слух']] as const).map(([skill, title]) => {
          const values = Object.values(progress.wordSkills).flatMap(item => item[skill] ? [item[skill]!] : [])
          const total = values.reduce((sum, item) => sum + item.attempts, 0)
          const independent = values.reduce((sum, item) => sum + item.independent, 0)
          return <p key={skill}><strong>{title}</strong><span>{independent}/{total} без подсказки</span></p>
        })}
        <p><strong>Грамматика</strong><span>{masteredGrammar}/{grammarLessons.length} подтверждено повторением</span></p>
        <small>Самооценка лексики включает дополнительную практику. Она не заменяет проверку с преподавателем.</small>
      </section>

      <section className="daily-section">
        <div className="section-title">
          <div><p className="kicker">Ваш ритм на сегодня</p><h2>Ежедневная тренировка</h2></div>
          <span>{doneToday}/6 шагов</span>
        </div>
        <div className="goal-list">
          <GoalRow icon={Layers3} label={'Лексика · ' + queue.cards.length + ' в очереди'} current={Math.min(today.words, wordTarget)} target={wordTarget} onClick={() => onNavigate('words')} />
          <GoalRow icon={GraduationCap} label={dueGrammar ? 'Повторить грамматику · ' + dueGrammar + ' уроков' : 'Урок грамматики'} current={today.grammar} target={1} onClick={() => onNavigate('grammar')} />
          <GoalRow icon={BookOpenText} label="Ответить на вопрос вслух" current={oralToday} target={1} onClick={() => onNavigate('sentences')} />
          <GoalRow icon={BookOpenText} label="Смешать изученные правила" current={mixedToday} target={1} onClick={() => onNavigate('transfer')} />
          <GoalRow icon={BookOpenText} label="Описать картинку" current={picturesToday} target={1} onClick={() => onNavigate('pictures')} />
          <GoalRow icon={BookOpenText} label="Аудирование · официальный пример" current={today.listening} target={1} onClick={() => onNavigate('listening')} />
        </div>
      </section>

      <p className="study-note">Выберите следующий незавершённый шаг. Не обязательно выполнять все шесть ежедневно: регулярность важнее объёма.</p>
      <button className="secondary-button wide" onClick={() => onNavigate('backup')}>Мои данные · резервная копия и перенос</button>
      <section className="topics-preview">
        <div className="section-title compact">
          <div><p className="kicker">Материалы экзамена</p><h2>Ваши темы</h2></div>
          <button type="button" className="link-button" onClick={() => onNavigate('topics')}>Все темы <ArrowRight size={16} /></button>
        </div>
        <div className="topic-preview-grid">
          {topics.map((topic) => {
            const trained = topic.sentences.filter((item) => progress.sentenceAttempts[item.id] || progress.examRatings[item.id]).length
            return (
              <button type="button" className={`topic-preview topic-${topic.color}`} key={topic.id} onClick={() => onNavigate('topics')}>
                <span>{topic.titleLux}</span>
                <strong>{topic.titleRu}</strong>
                <small>{trained} из {topic.sentences.length} фраз</small>
              </button>
            )
          })}
        </div>
      </section>

      {!installed && (
        <section className="install-card">
          <span className="install-icon"><Smartphone size={23} /></span>
          <div><strong>Установите на телефон</strong><p>Прогресс и темы будут доступны как в обычном приложении.</p></div>
          {canInstall ? (
            <button type="button" onClick={onInstall}>Установить</button>
          ) : (
            <span className="install-hint"><Sparkles size={15} /> Меню браузера → «На экран Домой»</span>
          )}
        </section>
      )}
    </main>
  )
}

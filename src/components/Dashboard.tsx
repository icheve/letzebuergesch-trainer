import { Headphones, Images, Mic, RefreshCw, ArrowRight, BookOpenText, CalendarDays, Check, Flame, GraduationCap, Layers3, Smartphone, Sparkles } from 'lucide-react'
import { grammarLessons } from '../data/grammarLessons'
import { topics } from '../data/topics'
import type { DailyActivity, ProgressState } from '../types'
import type { NavigationTarget } from '../App'
import { delayedRecallStats } from '../utils/studyQueue'
import { grammarMastered } from '../utils/grammar'

import { dailyPlan, daysToExam, type Step } from '../utils/plan'
import { activeMistakes } from '../utils/mistakes'

const icons = {words:Layers3,grammar:GraduationCap,sentences:Mic,transfer:BookOpenText,listening:Headphones,pictures:Images,mistakes:RefreshCw}

function dateKey(date: Date) {
  return date.toLocaleDateString('sv-SE')
}

function calculateStreak(activity: DailyActivity[]) {
  const active = new Set(activity.filter((day) => day.words + day.sentences + day.exam + day.grammar + day.listening + (day.practice ?? 0) > 0).map((day) => day.date))
  const cursor = new Date()
  if (!active.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (active.has(dateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function GoalRow({ step, onClick }: {
  step: Step
  onClick: () => void
}) {
  const {label,current,goal:target,minutes} = step
  const Icon = icons[step.target]
  const complete = current >= target
  return (
    <button type="button" className={`goal-row ${complete ? 'complete' : ''}`} onClick={onClick}>
      <span className="goal-icon">{complete ? <Check size={20} /> : <Icon size={20} />}</span>
      <span className="goal-copy"><strong>{label}</strong><small>{Math.min(current, target)} из {target} · ≈ {minutes} мин</small></span>
      <span className="goal-track"><i style={{ width: `${Math.min(100, current / target * 100)}%` }} /></span>
      <ArrowRight size={18} />
    </button>
  )
}

export function Dashboard({
  progress,
  now,
  today,
  onNavigate,
  canInstall,
  installed,
  onInstall,
}: {
  now: number
  progress: ProgressState
  today: DailyActivity
  onNavigate: (tab: NavigationTarget, topicId?: string) => void
  canInstall: boolean
  installed: boolean
  onInstall: () => void
}) {
  const retention = delayedRecallStats(progress,now)
  const masteredGrammar = grammarLessons.filter(lesson => grammarMastered(progress.grammarLessons[lesson.id],now)).length
  const days = daysToExam(now)
  const streak = calculateStreak(progress.activity)
  const steps = dailyPlan(progress,today,now)
  const remaining = steps.filter(step=>step.current < step.goal)
  const minutes = remaining.reduce((sum,step)=>sum + step.minutes,0)
  const mistakes = activeMistakes(progress)
  const plural = new Intl.PluralRules('ru').select(days)
  return (
    <main className="screen dashboard">
      <header className="home-header">
        <div className="brand-mark"><span>L</span></div>
        <div className="brand-copy"><strong>Lëtzebuergesch</strong><small>Подготовка к Sproochentest</small></div>
        <div className="streak-badge"><Flame size={17} fill="currentColor" /><strong>{streak}</strong></div>
      </header>

      <section className="countdown-card">
        <div className="countdown-content">
          <p><CalendarDays size={16} /> До экзамена</p>
          <div className="day-count"><strong>{days}</strong><span>{plural === 'one' ? 'день' : plural === 'few' ? 'дня' : 'дней'}</span></div>
          <p className="countdown-note">29 апреля 2027</p>
        </div>
        <div className="readiness-ring" style={{ '--progress': `${(retention.percent ?? 0) * 3.6}deg` } as React.CSSProperties}>
          <div><strong>{retention.percent === null ? '—' : retention.percent + '%'}</strong><span>Вспомнил<br/>через 7+ дней</span></div>
        </div>
        <div className="lux-stripe" aria-hidden="true"><i /><i /><i /></div>
      </section>

      <section className="daily-section">
        <div className="section-title">
          <div><p className="kicker">{minutes ? 'Осталось около ' + minutes + ' мин' : 'Все шаги выполнены'}</p><h2>План на сегодня</h2></div>
          <span>{steps.length - remaining.length}/{steps.length}</span>
        </div>
        {remaining.length > 0 && <button className="primary-button wide plan-next" onClick={()=>onNavigate(remaining[0].target)}>
          {remaining.length === steps.length ? 'Начать' : 'Продолжить'} · {remaining[0].label.split(' · ')[0]} <ArrowRight size={18}/>
        </button>}
        <div className="goal-list">
          {steps.map(step=><GoalRow key={step.target} step={step} onClick={()=>onNavigate(step.target)}/>)}
        </div>
      </section>
      <button className="mistake-link" onClick={()=>onNavigate('mistakes')}><RefreshCw size={18}/>Мои ошибки <span>{mistakes.length} в работе</span><ArrowRight size={16}/></button>
      <section className="skill-summary recall-card">
        <h2>Прогресс по навыкам</h2>
        {([['production', 'Сказать'], ['meaning', 'Понять значение'], ['listening', 'Понять на слух']] as const).map(([skill, title]) => {
          const values = Object.values(progress.wordSkills).flatMap(item => item[skill] ? [item[skill]!] : [])
          const total = values.reduce((sum, item) => sum + item.attempts, 0)
          const independent = values.reduce((sum, item) => sum + item.independent, 0)
          return <p key={skill}><strong>{title}</strong><span>{independent}/{total} без подсказки</span></p>
        })}
        <p><strong>Грамматика</strong><span>{masteredGrammar}/{grammarLessons.length} подтверждено повторением</span></p>
        <small>За 30 дней после перерыва от 7 дней удалось вспомнить {retention.correct} из {retention.total} заданий без подсказок. {retention.total === 0 && 'Процент появится после первого такого повторения.'} В таблице — самооценки за всё время, включая дополнительную практику.</small>
      </section>

      <button className="secondary-button wide" onClick={() => onNavigate('backup')}>Мои данные · резервная копия и перенос</button>
      <section className="topics-preview">
        <div className="section-title compact">
          <div><p className="kicker">Материалы экзамена</p><h2>Ваши темы</h2></div>
          <button type="button" className="link-button" onClick={() => onNavigate('topics')}>Все темы <ArrowRight size={16} /></button>
        </div>
        <div className="topic-preview-grid">
          {topics.map((topic) => {
            const trained = topic.sentences.filter((item) => progress.oralAttempts[item.id] || progress.sentenceAttempts[item.id]?.correct || progress.examRatings[item.id]).length
            return (
              <button type="button" className={`topic-preview topic-${topic.color}`} key={topic.id} onClick={() => onNavigate('sentences', topic.id)}>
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

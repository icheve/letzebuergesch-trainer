import { useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2, Circle, Clock3 } from 'lucide-react'
import { pictureClosing, pictureExercises, pictureSteps } from '../data/pictureExercises'
import type { PicturePracticeMode, PicturePracticeProgress } from '../types'
import { formatCountdown, pictureCoverage } from '../utils/picturePractice'
import { shuffle } from '../utils/text'
import { usePersistentState } from '../hooks/usePersistentState'
import { useCountdown } from '../hooks/useCountdown'
import { VoiceRecorder, type VoiceRecorderHandle } from './VoiceRecorder'

const modes: Record<PicturePracticeMode, { title: string; description: string; seconds: number }> = {
  guided: { title: 'С опорой', description: 'Девять необязательных ориентиров, заметки и образцы. Без таймера.', seconds: 0 },
  memory: { title: 'По памяти · 2 минуты', description: 'Короткая самостоятельная тренировка без текста.', seconds: 120 },
  exam: { title: 'Экзаменационный темп · 5 минут', description: 'Фото без текстовой опоры. Тренировка темпа, а не полная имитация диалога с экзаменатором.', seconds: 300 },
}
interface PictureDraft {
  exerciseId: string; mode: PicturePracticeMode; phase: 'library' | 'mode' | 'practice' | 'result'
  notes: string[]; step: number; revealed: boolean; transcript: string; checked: string[]
  deadline: number; focus: string; retry: boolean; sampleVisible: boolean; candidates: string[]
}
const initial: PictureDraft = { exerciseId: '', mode: 'guided', phase: 'library', notes: [], step: 0, revealed: false, transcript: '', checked: [], deadline: 0, focus: '', retry: false, sampleVisible: false, candidates: [] }

export function PictureTrainer({ progress, onComplete }: {
  progress: Record<string, PicturePracticeProgress>
  onComplete: (id: string, mode: PicturePracticeMode, coverage: number) => void
}) {
  const [draft, setDraft] = usePersistentState<PictureDraft>('picture-session', initial)
  const [busy, setBusy] = useState(false)
  const finishing = useRef(false)
  const recorder = useRef<VoiceRecorderHandle>(null)
  const exercise = pictureExercises.find(item => item.id === draft.exerciseId)
  const finish = async () => {
    if (finishing.current) return
    finishing.current = true; setBusy(true)
    const transcript = await recorder.current?.stop()
    setDraft(current => ({ ...current, transcript: transcript || current.transcript, phase: 'result', deadline: 0 }))
    setBusy(false); finishing.current = false
  }
  const seconds = useCountdown(draft.phase === 'practice' ? draft.deadline : 0, () => { void finish() })
  const start = (mode: PicturePracticeMode, retry = false) => setDraft(current => ({
    ...current, mode, phase: 'practice', deadline: 0, retry, revealed: false, sampleVisible: false,
    checked: [], transcript: '', ...(retry ? {} : { notes: [], step: 0, focus: '' }),
  }))
  const library = () => setDraft(current => ({ ...current, phase: 'library', deadline: 0 }))
  const back = async () => { await recorder.current?.stop(); setDraft(current => ({ ...current, phase: 'mode', deadline: 0 })) }
  const list = draft.candidates.length ? pictureExercises.filter(item => draft.candidates.includes(item.id)) : pictureExercises
  if (draft.phase === 'library' || !exercise) return <>
    <section className="picture-intro-card"><div><p className="kicker">Устная практика</p><h2>Описание картинки</h2>
      <p>Девять шагов — учебная опора, не официальный чек-лист экзамена. Выбирайте то, что уместно на фото; завершение <span lang="lb">{pictureClosing.phrase}</span> необязательно.</p>
    </div></section>
    <div className="recall-ratings">
      <button className="secondary-button" onClick={() => setDraft({ ...draft, candidates: shuffle(pictureExercises.map(item => item.id)).slice(0, 3) })}>Выбрать из трёх случайных фото</button>
      {draft.candidates.length > 0 && <button className="text-button" onClick={() => setDraft({ ...draft, candidates: [] })}>Все фото</button>}
    </div>
    <div className="picture-library-grid">{list.map(item => <button className="picture-library-card" key={item.id} onClick={() => setDraft({ ...draft, exerciseId: item.id, phase: 'mode' })}>
      <img src={item.imageUrl} alt={item.title} /><span className="picture-library-copy"><strong>{item.title}</strong><span>{progress[item.id] ? 'Тренировок: ' + progress[item.id].attempts : 'Ещё не тренировались'}</span></span>
    </button>)}</div>
  </>
  if (draft.phase === 'mode') return <>
    <button className="back-button" onClick={library}><ArrowLeft size={18} />К картинкам</button>
    <img className="picture-practice-image" src={exercise.imageUrl} alt={exercise.title} />
    <h2>{exercise.title}</h2>
    <div className="picture-mode-grid">{(Object.keys(modes) as PicturePracticeMode[]).map(mode => <button key={mode} onClick={() => start(mode)}><div><strong>{modes[mode].title}</strong><p>{modes[mode].description}</p></div></button>)}</div>
    <p className="study-note">По данным <a href="https://www.inll.lu/fr/sproochentest/" target="_blank" rel="noreferrer">INLL</a>, устная часть состоит из двух заданий примерно по 5 минут. Здесь тренируется только описание; короткий режим — дополнительное упражнение.</p>
  </>
  const step = pictureSteps[draft.step] ?? pictureSteps[0]
  const saveNote = (note: string) => {
    const notes = pictureSteps.map((_, index) => index === draft.step ? note : draft.notes[index] ?? '')
    setDraft({ ...draft, notes })
  }
  const activeTimed = draft.mode !== 'guided'
  return <>
    <div className="picture-practice-topbar">
      <button className="back-button" disabled={busy} onClick={() => { void back() }}><ArrowLeft size={18} />К режимам</button>
      {draft.phase === 'practice' && activeTimed && <span className="picture-timer" data-testid="picture-countdown"><Clock3 size={18} />{formatCountdown(draft.deadline ? seconds : modes[draft.mode].seconds)}</span>}
    </div>
    <img className="picture-practice-image" src={exercise.imageUrl} alt={exercise.title} />
    {draft.phase === 'practice' && <>
      <p className="kicker">{draft.retry ? 'Вторая попытка' : modes[draft.mode].title}</p>
      {draft.focus && <p className="study-note">Мой фокус: {draft.focus}</p>}
      {activeTimed && !draft.deadline && <button className="primary-button wide" onClick={() => setDraft({ ...draft, deadline: Date.now() + modes[draft.mode].seconds * 1000 })}>Запустить таймер</button>}
      {draft.mode === 'guided' && <>
        <div className="picture-step-strip" aria-label="Шаги описания">{pictureSteps.map((item, index) => <button className={index === draft.step ? 'active' : ''} key={item.id} onClick={() => setDraft({ ...draft, step: index, revealed: false })}>{item.number}</button>)}</div>
        <section className="picture-guide-card">
          <h2>{step.title}</h2><p>{step.prompt}</p>
          <div className="picture-starters">{step.starters.map(starter => <button key={starter} lang="lb" onClick={() => {
            saveNote(starter)
          }}>{starter}</button>)}</div>
          <label className="picture-note-field"><span>Ваша заметка (необязательно)</span><textarea lang="lb" value={draft.notes[draft.step] ?? ''} onChange={event => {
            saveNote(event.target.value)
          }} /></label>
          <button className="text-button" onClick={() => setDraft({ ...draft, revealed: !draft.revealed })}>{draft.revealed ? 'Скрыть образец шага' : 'Показать образец шага'}</button>
          {draft.revealed && <p lang="lb">{exercise.sampleByStep[draft.step]}</p>}
        </section>
      </>}
    </>}
    <VoiceRecorder ref={recorder} recordingKey={'picture:' + exercise.id} readOnly={draft.phase === 'result'}
      onTranscriptChange={value => setDraft(current => ({ ...current, transcript: value }))} />
    {draft.phase === 'practice' ? <>
      <p className="study-note">Запись можно не включать: произнесите ответ вслух. Таймер продолжает идти при смене вкладки; ответ и заметки сохраняются.</p>
      <button className="primary-button wide" disabled={busy} onClick={() => { void finish() }}>{busy ? 'Завершаю запись…' : 'Завершить и перейти к самопроверке'}</button>
    </> : <section className="picture-result-card">
      <h2>Самопроверка, не оценка экзамена</h2>
      <p>Прослушайте запись и отметьте, о чём вы действительно рассказали связными фразами. Приложение не проверяет смысл, грамматику или произношение по набору ключевых слов.</p>
      <strong>{draft.checked.length} из {pictureSteps.length} ориентиров отмечено</strong>
      <div className="picture-result-checklist">{pictureSteps.map(item => <button key={item.id} className={draft.checked.includes(item.id) ? 'done' : ''} onClick={() => setDraft({ ...draft, checked: draft.checked.includes(item.id) ? draft.checked.filter(id => id !== item.id) : [...draft.checked, item.id] })}>
        {draft.checked.includes(item.id) ? <CheckCircle2 size={18} /> : <Circle size={18} />}<span>{item.title}</span>
      </button>)}</div>
      <p className="study-note">Все пункты не обязательны: важнее понятный, уместный рассказ. Число отметок не показывает уровень языка.</p>
      <button className="text-button" onClick={() => setDraft({ ...draft, sampleVisible: !draft.sampleVisible })}>{draft.sampleVisible ? 'Скрыть полный образец' : 'Сравнить с образцом'}</button>
      {draft.sampleVisible && <ol className="picture-full-sample" lang="lb">{exercise.sampleByStep.map((line, index) => <li key={index}>{line}</li>)}</ol>}
      <label className="picture-note-field"><span>Что улучшить во второй попытке?</span><textarea value={draft.focus} onChange={event => setDraft({ ...draft, focus: event.target.value })} placeholder="Одна деталь: связность, порядок слов или описание действий" /></label>
      <div className="recall-ratings">
        <button className="secondary-button" onClick={() => start('memory', true)}>Сказать ещё раз без опоры</button>
        <button className="primary-button" onClick={() => { onComplete(exercise.id, draft.mode, pictureCoverage(new Set(draft.checked))); setDraft(initial) }}>Сохранить тренировку</button>
      </div>
    </section>}
  </>
}

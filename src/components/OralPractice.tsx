import { useRef, useState } from 'react'
import { usePersistentState } from '../hooks/usePersistentState'
import { VoiceRecorder, type VoiceRecorderHandle } from './VoiceRecorder'

export function OralPractice({ id, question, translation, sample, explanation, onComplete }: {
  id: string; question: string; translation: string; sample: string; explanation?: string
  onComplete: (independent: boolean) => void
}) {
  const [draft, setDraft] = usePersistentState('oral:' + id, {
    phase: 'first' as 'first' | 'review' | 'retry' | 'done', assisted: false,
    translation: false, starter: false, independent: false, focus: '', spoken: false,
  })
  const [busy, setBusy] = useState(false)
  const recorder = useRef<VoiceRecorderHandle>(null)
  const reveal = async () => {
    setBusy(true)
    await recorder.current?.stop()
    setDraft(current => ({ ...current, phase: 'review' }))
    setBusy(false)
  }
  return <section className="oral-practice recall-card">
    <p className="kicker">{draft.phase === 'retry' ? 'Вторая попытка · без образца' : 'Ответ без готовых вариантов'}</p>
    <h2 lang="lb">{question}</h2>
    {(draft.phase === 'first' || draft.phase === 'retry') && <>
      <p>Ответьте вслух. Можно записать себя или говорить без микрофона.</p>
      <div className="recall-ratings">
        <button className="text-button" onClick={() => setDraft({ ...draft, translation: true, assisted: true })}>Опора на русском</button>
        <button className="text-button" onClick={() => setDraft({ ...draft, starter: true, assisted: true })}>Начало ответа</button>
      </div>
      {draft.translation && <p>{translation}</p>}
      {draft.starter && <p lang="lb">{sample.split(/\s+/).slice(0, 3).join(' ')}…</p>}
    </>}
    <VoiceRecorder ref={recorder} recordingKey={'oral:' + id} readOnly={draft.phase === 'review' || draft.phase === 'done'} />
    {(draft.phase === 'first' || draft.phase === 'retry') && <>
      <label className="study-checkbox"><input type="checkbox" checked={draft.spoken} onChange={event => setDraft({ ...draft, spoken: event.target.checked })} /> Я произнёс ответ вслух</label>
      {draft.phase === 'first' ?
        <button className="primary-button wide" disabled={!draft.spoken || busy} onClick={() => { void reveal() }}>Завершить ответ и сравнить</button> :
        <button className="primary-button wide" disabled={!draft.spoken || busy} onClick={async () => {
          setBusy(true); await recorder.current?.stop()
          setDraft(current => ({ ...current, phase: 'done' })); setBusy(false)
        }}>Завершить вторую попытку</button>}
    </>}
    {draft.phase === 'review' && <>
      <h3>Один из возможных ответов</h3><p className="oral-sample" lang="lb">{sample}</p>
      {explanation && <p>{explanation}</p>}
      <p className="study-note">Сравните смысл и порядок слов. Свой правильный ответ не обязан дословно совпадать с образцом. Это самопроверка, не автоматическая оценка.</p>
      <label className="study-checkbox"><input type="checkbox" checked={draft.independent} disabled={draft.assisted} onChange={event => setDraft({ ...draft, independent: event.target.checked })} /> Первая попытка получилась самостоятельно</label>
      {draft.assisted && <p className="study-note">Использована опора: первая попытка отмечается как ответ с подсказкой.</p>}
      <label className="picture-note-field"><span>Одно улучшение для следующей попытки</span><textarea value={draft.focus} onChange={event => setDraft({ ...draft, focus: event.target.value })} placeholder="Например: поставить глагол на второе место" /></label>
      <button className="primary-button wide" onClick={() => setDraft({ ...draft, phase: 'retry', translation: false, starter: false, spoken: false })}>Скрыть образец и сказать ещё раз</button>
    </>}
    {draft.phase === 'retry' && draft.focus && <p className="study-note">Мой фокус: {draft.focus}</p>}
    {draft.phase === 'done' && <>
      <h3>Сравните две попытки</h3><p>Стало ли легче говорить? Удалось ли исправить выбранную деталь?</p>
      <p lang="lb">{sample}</p>
      <button className="primary-button wide" onClick={() => onComplete(draft.independent)}>Сохранить и продолжить</button>
    </>}
  </section>
}

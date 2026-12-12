import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CircleStop, Mic, Trash2 } from 'lucide-react'
import { deleteRecording, loadRecordings, saveRecording, type SavedRecording } from '../utils/recordings'

interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void; stop: () => void; abort: () => void
}
function recognitionConstructor() {
  const browser = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}
export interface VoiceRecorderHandle { stop: () => Promise<string> }
interface Props {
  recordingKey?: string
  readOnly?: boolean
  onTranscriptChange?: (value: string) => void
  onRecordingChange?: (value: boolean) => void
}
export const VoiceRecorder = forwardRef<VoiceRecorderHandle, Props>(function VoiceRecorder({
  recordingKey = 'free-practice', readOnly = false, onTranscriptChange, onRecordingChange,
}, ref) {
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState<SavedRecording[]>([])
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')
  const [speechNote, setSpeechNote] = useState('')
  const media = useRef<MediaRecorder | null>(null)
  const recognition = useRef<Recognition | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const alive = useRef(true)
  const requestId = useRef(0)
  const text = useRef('')
  const transcriptCallback = useRef(onTranscriptChange)
  const recordingCallback = useRef(onRecordingChange)
  transcriptCallback.current = onTranscriptChange
  recordingCallback.current = onRecordingChange
  const finished = useRef<Promise<void>>(Promise.resolve())
  const recognitionEnded = useRef<() => void>(() => {})
  const stopRef = useRef<() => Promise<string>>(async () => '')
  const keyRef = useRef(recordingKey)
  keyRef.current = recordingKey

  useEffect(() => {
    alive.current = true
    let cancelled = false
    void loadRecordings(recordingKey).then(saved => {
      if (!cancelled) setItems(saved)
    }).catch(() => { if (!cancelled) setError('Хранилище записей недоступно. Скачайте важную запись до выхода.') })
    return () => { cancelled = true; alive.current = false; void stopRef.current() }
  }, [recordingKey])

  const stop = useCallback(async () => {
    requestId.current++
    const active = media.current
    if (active && active.state !== 'inactive') active.stop()
    const speech = recognition.current
    recognition.current = null
    try { speech?.stop() } catch { recognitionEnded.current() }
    if (!speech) recognitionEnded.current()
    await finished.current
    if (alive.current) { setRecording(false); setBusy(false) }
    recordingCallback.current?.(false)
    return text.current
  }, [])
  stopRef.current = stop
  useImperativeHandle(ref, () => ({ stop }), [stop])

  const start = async () => {
    if (busy || recording) return
    const request = ++requestId.current
    setBusy(true); setError(''); setSpeechNote(''); setTranscript(''); text.current = ''
    transcriptCallback.current?.('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Запись не поддерживается. Можно ответить вслух и сравнить себя с образцом.'); setBusy(false); return
    }
    try {
      const activeStream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current || request !== requestId.current) { activeStream.getTracks().forEach(track => track.stop()); return }
      stream.current = activeStream
      const active = new MediaRecorder(activeStream)
      media.current = active
      const chunks: Blob[] = []
      let endSpeech: () => void = () => {}
      const speechDone = new Promise<void>(resolve => { endSpeech = resolve })
      recognitionEnded.current = endSpeech
      const Recognition = recognitionConstructor()
      if (Recognition) {
        const speech = new Recognition()
        recognition.current = speech
        speech.lang = 'lb-LU'; speech.continuous = true; speech.interimResults = true
        speech.onresult = event => {
          text.current = Array.from(event.results).map(result => result[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim()
          if (alive.current) { setTranscript(text.current); transcriptCallback.current?.(text.current) }
        }
        speech.onerror = event => {
          if (alive.current && event.error !== 'aborted') setSpeechNote('Распознавание недоступно или неточно. Используйте запись для самопроверки.')
          endSpeech()
        }
        speech.onend = endSpeech
        try { speech.start() } catch { recognition.current = null; endSpeech(); setSpeechNote('Не удалось запустить распознавание.') }
      } else { endSpeech(); setSpeechNote('Браузер не поддерживает распознавание. Аудиозапись работает отдельно.') }
      const activeSpeech = recognition.current
      const exercise = keyRef.current
      active.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data) })
      finished.current = new Promise<void>(resolve => {
        active.addEventListener('stop', async () => {
          activeStream.getTracks().forEach(track => track.stop())
          if (media.current === active) media.current = null
          await Promise.race([speechDone, new Promise<void>(done => window.setTimeout(done, 1800))])
          // Do not accept late recognition events after this recording has finalized.
          if (activeSpeech) { activeSpeech.onresult = null; try { activeSpeech.abort() } catch { /* already ended */ } }
          const item: SavedRecording = { id: crypto.randomUUID(), exercise, at: Date.now(), transcript: text.current, blob: new Blob(chunks, { type: active.mimeType || 'audio/webm' }) }
          if (item.blob.size) {
            if (alive.current) setItems(previous => [...previous, item].slice(-2))
            try { await saveRecording(item) } catch {
              if (alive.current) setError('Не удалось сохранить запись на устройстве. Скачайте её до выхода.')
            }
          }
          resolve()
        }, { once: true })
      })
      active.start()
      setRecording(true); setBusy(false); recordingCallback.current?.(true)
    } catch {
      stream.current?.getTracks().forEach(track => track.stop())
      setError('Разрешите доступ к микрофону или выполните упражнение вслух без записи.')
      setBusy(false)
    }
  }
  return <section className="voice-recorder">
    {!readOnly && <button type="button" className={'record-button' + (recording ? ' recording' : '')} disabled={busy}
      onClick={() => { if (recording) { setBusy(true); void stop() } else void start() }}>
      {recording ? <CircleStop size={18} /> : <Mic size={18} />}
      {busy ? 'Подождите…' : recording ? 'Остановить запись' : items.length ? 'Записать ещё одну попытку' : 'Записать и распознать ответ'}
    </button>}
    <p className="study-note">Запись хранится на этом устройстве: последние две попытки задания, не более 30 записей всего. Распознавание браузера может отправлять речь своему сервису; это не оценка произношения или смысла.</p>
    {items.map((item, index) => <RecordingPlayer key={item.id} item={item} label={items.length > 1 ? 'Попытка ' + (index + 1) : 'Ваш ответ'} onDelete={() => {
      void deleteRecording(item.id).then(() => setItems(current => current.filter(entry => entry.id !== item.id))).catch(() => setError('Не удалось удалить запись.'))
    }} />)}
    {transcript && <p aria-live="polite"><strong>Распознано браузером:</strong> <span lang="lb">{transcript}</span></p>}
    {speechNote && <p className="study-note">{speechNote}</p>}
    {error && <p className="record-error" role="status">{error}</p>}
  </section>
})

function RecordingPlayer({ item, label, onDelete }: { item: SavedRecording; label: string; onDelete: () => void }) {
  const [url, setUrl] = useState('')
  useEffect(() => { const next = URL.createObjectURL(item.blob); setUrl(next); return () => URL.revokeObjectURL(next) }, [item.blob])
  return <div className="saved-recording">
    <strong>{label}</strong>
    <audio src={url || undefined} controls aria-label={label} />
    <div className="recording-links"><a href={url} download={'letz-answer-' + item.at + (item.blob.type.includes('mp4') ? '.mp4' : '.webm')}>Скачать запись</a><button type="button" onClick={onDelete} aria-label={'Удалить: ' + label}><Trash2 size={16} /></button></div>
    {item.transcript && <details><summary>Распознанный текст</summary><p lang="lb">{item.transcript}</p></details>}
  </div>
}

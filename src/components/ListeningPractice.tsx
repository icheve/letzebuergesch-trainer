import { usePersistentState } from '../hooks/usePersistentState'
export function ListeningPractice({ onComplete, onBack }: { onComplete: () => void; onBack: () => void }) {
  const [draft, setDraft] = usePersistentState('listening', { listened: false, checked: false, notes: '', saved: false })
  return <main className="screen">
    <button className="back-button" onClick={onBack}>На главную</button>
    <h1>Аудирование в контексте</h1>
    <p>Отдельные слова LOD помогают различать звуки, но для экзамена нужна также практика связной речи. Ниже — самостоятельная работа с официальным примером INLL.</p>
    <section className="recall-card">
      <h2>1. Сначала слушайте</h2>
      <p>Откройте раздел «Exemples d’épreuves → Compréhension orale». Скачайте инструкции и лист ответов. Сначала выполните задание без просмотра corrigé (ключей).</p>
      <a className="primary-button" href="https://www.inll.lu/fr/sproochentest/" target="_blank" rel="noreferrer">Официальные задания INLL ↗</a>
      <p className="study-note">Откроется внешний сайт. Встроенная озвучка приложения остаётся только из LOD; пример INLL не копируется и не озвучивается здесь.</p>
      <label className="study-checkbox"><input type="checkbox" checked={draft.listened} onChange={event => setDraft({ ...draft, listened: event.target.checked, saved: false })} /> Я прослушал и выбрал ответы</label>
      <h2>2. Проверьте и прослушайте трудное место</h2>
      <p>Сравните с ключами. Определите, что помешало: незнакомое слово, скорость речи или неверно понятый вопрос.</p>
      <label className="picture-note-field"><span>Что я не расслышал или понял иначе?</span><textarea value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} /></label>
      <label className="study-checkbox"><input type="checkbox" checked={draft.checked} onChange={event => setDraft({ ...draft, checked: event.target.checked, saved: false })} /> Я разобрал ответы</label>
      <button className="primary-button wide" disabled={!draft.listened || !draft.checked || draft.saved} onClick={() => { onComplete(); setDraft({ ...draft, saved: true }) }}>{draft.saved ? 'Практика отмечена' : 'Отметить выполненную практику'}</button>
      {draft.saved && <button className="text-button" onClick={() => setDraft({ listened: false, checked: false, notes: '', saved: false })}>Новая практика</button>}
      <p className="study-note">Фиксируется ваше подтверждение занятия, а не автоматически измеренный уровень B1.</p>
    </section>
  </main>
}

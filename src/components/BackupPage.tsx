import { useState } from 'react'
import type { ProgressState } from '../types'
import { exportBackup, parseBackup, restoreBackup } from '../utils/storage'
export function BackupPage({ progress, onBack }: { progress: ProgressState; onBack: () => void }) {
  const [pending, setPending] = useState<ReturnType<typeof parseBackup>>()
  const [message, setMessage] = useState('')
  const download = () => {
    try {
      const blob = new Blob([JSON.stringify(exportBackup(progress), null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = 'letz-progress-' + new Date().toISOString().slice(0, 10) + '.json'
      link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Копия подготовлена. Сохраните JSON-файл в надёжном месте.')
    } catch { setMessage('Не удалось создать копию. Возможно, браузер запретил доступ к хранилищу.') }
  }
  return <main className="screen">
    <button className="back-button" onClick={onBack}>На главную</button><h1>Мои данные</h1>
    <section className="recall-card">
      <p>Прогресс и черновики хранятся в этом браузере. У друга будет свой прогресс. Синхронизации с сервером или между устройствами нет.</p>
      <button className="primary-button wide" onClick={download}>Скачать резервную копию</button>
      <p className="study-note">В JSON входят интервалы, попытки, уроки и незаконченные упражнения. Аудиозаписи не входят: скачивайте нужные записи отдельно под проигрывателем. Копия может содержать ваши личные ответы.</p>
      <h2>Перенести или восстановить прогресс</h2>
      <label className="study-select">Выберите JSON-файл
        <input type="file" accept=".json,application/json" onChange={async event => {
          const file = event.target.files?.[0]; setPending(undefined); if (!file) return
          try {
            if (file.size > 20_000_000) throw new Error('Файл больше 20 МБ.')
            setPending(parseBackup(await file.text())); setMessage('')
          } catch (error) { setMessage(error instanceof Error ? error.message : 'Не удалось прочитать файл.') }
          event.target.value = ''
        }} />
      </label>
      {pending && <section className="backup-confirm">
        <h3>Файл проверен</h3>
        <p>{Object.keys(pending.progress.reviews).length} карточек · {Object.keys(pending.progress.grammarLessons).length} уроков · {Object.keys(pending.drafts).length} черновиков</p>
        <p>Восстановление заменит текущий прогресс, не объединит его. Сначала скачайте копию текущих данных. Записи голоса не изменятся.</p>
        <button className="primary-button" onClick={() => {
          try { restoreBackup(pending); window.location.reload() } catch { setMessage('Не удалось восстановить: не хватает места или хранилище недоступно. Прежние данные сохранены, повторите после экспорта.'); setPending(undefined) }
        }}>Заменить прогресс из файла</button>
        <button className="text-button" onClick={() => setPending(undefined)}>Отмена</button>
      </section>}
      {message && <p role="status">{message}</p>}
    </section>
  </main>
}

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { BottomNav, type Tab } from './components/BottomNav'
import { Dashboard } from './components/Dashboard'
import { GrammarTrainer } from './components/GrammarTrainer'
import { SentenceTrainer } from './components/SentenceTrainer'
import { TopicsPage } from './components/TopicsPage'
import { WordTrainer } from './components/WordTrainer'
import { PictureTrainer } from './components/PictureTrainer'
import { MixedPractice } from './components/MixedPractice'
import { ListeningPractice } from './components/ListeningPractice'
import { BackupPage } from './components/BackupPage'
import { useInstallPrompt } from './hooks/useInstallPrompt'
import { useProgress } from './hooks/useProgress'
import { usePersistentState } from './hooks/usePersistentState'
export type NavigationTarget = Tab | 'pictures' | 'transfer' | 'listening' | 'backup'

export default function App() {
  const [tab, setTab] = usePersistentState<NavigationTarget>('navigation', 'home')
  const [online, setOnline] = useState(navigator.onLine)
  const [storageError, setStorageError] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const state = useProgress()
  const { progress, today } = state
  const { canInstall, installed, install } = useInstallPrompt()
  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    const failed = () => setStorageError(true)
    const updated = () => setUpdateReady(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    window.addEventListener('letz-storage-error', failed)
    window.addEventListener('letz-update-ready', updated)
    return () => {
      window.removeEventListener('online', goOnline); window.removeEventListener('offline', goOffline)
      window.removeEventListener('letz-storage-error', failed); window.removeEventListener('letz-update-ready', updated)
    }
  }, [])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [tab])
  const home = () => setTab('home')
  const active: Tab = tab === 'pictures' ? 'topics' : tab === 'transfer' ? 'grammar' : tab === 'listening' || tab === 'backup' ? 'home' : tab
  return <div className="app-shell">
    {!online && <div className="offline-banner"><WifiOff size={15} />Офлайн · используются скачанные материалы</div>}
    {storageError && <div className="storage-banner" role="alert">Не удаётся сохранить данные на устройстве. Не закрывайте приложение; скачайте резервную копию. <button onClick={() => setTab('backup')}>Мои данные</button></div>}
    {updateReady && <div className="update-banner">Доступна новая версия. Завершите запись перед обновлением. <button onClick={() => window.location.reload()}>Обновить</button></div>}
    {tab === 'home' && <Dashboard progress={progress} today={today} onNavigate={setTab} canInstall={canInstall} installed={installed} onInstall={() => { void install() }} />}
    {tab === 'words' && <WordTrainer progress={progress} reviewCard={state.reviewCard} introduceWord={state.introduceWord} />}
    {tab === 'sentences' && <SentenceTrainer progress={progress} recordSentence={state.recordSentence} recordOral={state.recordOral} saveSentenceDeck={state.saveSentenceDeck} selectTopic={state.selectSentenceTopic} />}
    {tab === 'grammar' && <GrammarTrainer progress={progress} rateExam={state.rateExam} saveGrammarSession={state.saveGrammarSession} completeGrammarLesson={state.completeGrammarLesson} recordTransfer={state.recordTransfer} />}
    {tab === 'topics' && <TopicsPage progress={progress} completePicturePractice={state.completePicturePractice} />}
    {tab === 'pictures' && <main className="screen"><button className="back-button" onClick={home}>На главную</button><h1>Картинки</h1><PictureTrainer progress={progress.picturePractice} onComplete={state.completePicturePractice} /></main>}
    {tab === 'transfer' && <MixedPractice progress={progress} recordTransfer={state.recordTransfer} onBack={home} />}
    {tab === 'listening' && <ListeningPractice onComplete={state.recordListening} onBack={home} />}
    {tab === 'backup' && <BackupPage progress={progress} onBack={home} />}
    <BottomNav active={active} onChange={setTab} />
  </div>
}

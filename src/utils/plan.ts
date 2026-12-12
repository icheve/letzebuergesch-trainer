import type { DailyActivity, ProgressState } from '../types'
import { dayKey, vocabularyQueue } from './studyQueue'
import { activeMistakes } from './mistakes'
import { grammarLessons } from '../data/grammarLessons'
import { transferItems } from './transfer'
import { day } from './srs'

export const examDate = '2027-04-29'
export function daysToExam(now = Date.now()) {
  const today = new Date(now)
  return Math.max(0, (Date.parse(examDate) - Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())) / day)
}
export type Step = { target: 'words'|'grammar'|'sentences'|'pictures'|'transfer'|'listening'|'mistakes'; label:string; current:number; goal:number; minutes:number }

export function dailyPlan(progress:ProgressState, today:DailyActivity, now=Date.now()) {
  const date = dayKey(now)
  const isToday = (at?:number) => at !== undefined && dayKey(at) === date
  const queue = vocabularyQueue(progress,'all',now)
  const due = activeMistakes(progress).filter(item=>item.dueAt <= now)
  const reviewed = Object.values(progress.mistakes).filter(item=>isToday(item.reviewedAt)).length
  const spoken = Object.values(progress.oralAttempts).filter(item=>isToday(item.lastAt)).length
  const pictures = Object.values(progress.picturePractice).filter(item=>isToday(item.lastCompletedAt)).length
  const mixed = Object.values(progress.transferAttempts).filter(item=>isToday(item.lastAt)).length
  const grammar = grammarLessons.filter(l=>progress.grammarLessons[l.id]?.dueAt <= now)
  const canMix = transferItems.some(item => progress.grammarLessons[item.lesson.id] && (progress.transferAttempts[item.id]?.dueAt ?? 0) <= now)
  const reviews = progress.reviewHistory.filter(entry=>entry.scheduled && isToday(entry.at)).length
  const words = reviews + queue.introducedToday
  const steps:Step[] = []
  if (due.length || reviewed) steps.push({target:'mistakes',label:'Разобрать ошибки',current:reviewed,goal:Math.min(5,due.length+reviewed),minutes:5})
  if (words + queue.cards.length) steps.push({target:'words',label:'Лексика · повторить ' + queue.due + ' · новых ' + queue.fresh,current:words,goal:Math.min(15,words+queue.cards.length),minutes:8})
  if (today.grammar || grammar.length || progress.grammarSession || grammarLessons.some(l=>!progress.grammarLessons[l.id]))
    steps.push({target:'grammar',label:progress.grammarSession?'Продолжить урок':grammar.length?'Повторить правило':'Пройти урок',current:today.grammar,goal:1,minutes:7})
  steps.push({target:'sentences', label:'Ответить вслух',current:spoken,goal:daysToExam(now)<=30?5:3,minutes:10})
  if (mixed || canMix) steps.push({target:'transfer',label:'Применить правило в другой теме',current:mixed,goal:1,minutes:5})
  steps.push({target:'listening',label:'Аудирование INLL',current:today.listening,goal:1,minutes:10})
  steps.push({target:'pictures',label:'Описать фотографию',current:pictures,goal:1,minutes:5})
  return steps
}

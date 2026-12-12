import { describe,expect,it } from 'vitest'
import { initialSchedules, scheduleReview, schedulesFor, summary, day } from './srs'
import { EMPTY_PROGRESS, parseBackup } from './storage'
import { mark } from './mistakes'
import { vocabularyQueue } from './studyQueue'
import { allVocabulary } from '../data/topics'
import { dailyPlan, daysToExam } from './plan'

const now = new Date(2026,11,12,12).getTime()
const id = allVocabulary[0].id
const today = { date:'2026-12-12', words:0, sentences:0, exam:0, grammar:0, listening:0 }
describe('FSRS-6',()=>{
  it('initializes a distinct memory state for each skill',()=>{
    const set = initialSchedules(now)
    const good = scheduleReview(set.production,'good',now)
    expect(good.stability).toBeGreaterThan(0)
    expect(good.difficulty).toBeGreaterThan(0)
    expect(good.dueAt).toBeGreaterThan(now)
    expect(scheduleReview(set.production,'easy',now).dueAt).toBeGreaterThan(good.dueAt)
    expect(set.meaning.reps).toBe(0)
    const forgotten = scheduleReview(good,'again',good.dueAt)
    expect(forgotten.lapses).toBe(1)
    expect(forgotten.dueAt-good.dueAt).toBe(600000)
    expect(forgotten.stability).toBeLessThan(good.stability)
  })
  it('respects manual skill filters and preserves memory in backup',()=>{
    const set = initialSchedules(now,'listening')
    const p = {...EMPTY_PROGRESS,reviews:{[id]:summary(set)},schedules:{[id]:set}}
    expect(vocabularyQueue(p,'all',now,'listening').due).toBe(1)
    expect(vocabularyQueue(p,'all',now,'meaning').due).toBe(0)
    set.listening = scheduleReview(set.listening,'good',now)
    expect(vocabularyQueue(p,'all',now+day,'production').due).toBe(1)
    const backup = parseBackup(JSON.stringify({format:'letz-28-backup',version:2,progress:p,drafts:{}}))
    expect(backup.progress.schedules).toEqual(p.schedules)
  })
  it('retains the original deadline for legacy cards',()=>{
    const p = {...EMPTY_PROGRESS,reviews:{[id]:summary(initialSchedules(now+day))}}
    expect(schedulesFor(p,id)?.production.dueAt).toBe(now+day)
  })
})
describe('adaptive learning',()=>{
  it('counts calendar days across daylight saving changes',()=>{
    expect(daysToExam(now)).toBe(138)
    expect(daysToExam(new Date(2027,3,29).getTime())).toBe(0)
  })
  it('requires two spaced independent successes and prioritizes due mistakes',()=>{
    const mistakes = mark({},'order','test',false,now)
    const p = {...EMPTY_PROGRESS,mistakes}
    expect(dailyPlan(p,today,now)[0].target).toBe('words')
    expect(dailyPlan(p,today,now+600000)[0].target).toBe('mistakes')
    expect(mark(mistakes,'order','test',true,now)).toBe(mistakes)
    const passed = mark(mistakes,'order','test',true,now+600000)
    expect(passed['order:test'].streak).toBe(1)
    expect(mark(passed,'order','test',true,now+4*day)['order:test'].streak).toBe(2)
  })
})

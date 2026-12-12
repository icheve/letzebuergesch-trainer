import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const base = '/letzebuergesch-trainer/'
const server = await preview({base, preview:{host:'127.0.0.1', port:4188, strictPort:true}})
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try {
  const ctx=await browser.newContext({viewport:{width:375,height:812},permissions:['microphone']})
  const p=await ctx.newPage()
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(7500)
  const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
  const storage='letzebuergesch-28-progress-v1'
  const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),storage)
  await p.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){this.timer=setInterval(()=>this.onresult?.({results:[{0:{transcript:String(Date.now())}}]}),150)}
      stop(){clearInterval(this.timer);this.onend?.()}
      abort(){this.stop()}
    }
  })
  await p.goto('http://127.0.0.1:4188'+base)
  await p.getByText('29 апреля 2027').waitFor()
  await p.waitForFunction(async()=>!!navigator.serviceWorker.controller && !!await caches.match('./audio/lod/zopp1.m4a'))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  if (process.env.STUDY_SCREEN) await p.screenshot({path:'tmp/home.png'})
  await click('Лексика')
  await click('Познакомился — дальше')
  const data=await state()
  const id=Object.keys(data.reviews)[0]
  assert(data.schedules[id].production.dueAt>Date.now())
  data.schedules[id].production.dueAt=Date.now()-1
  const update=async value=>{
    await p.evaluate(([key,raw])=>localStorage.setItem(key,JSON.stringify(raw)),[storage,value])
    await p.reload()
    await p.locator('main').waitFor()
  }
  await update(data)
  await click(/Нужны варианты/)
  await p.locator('.vocabulary-choice-grid button').first().click()
  await click(/Была подсказка/)
  const after=await state()
  assert.equal(after.schedules[id].production.reps,1)
  assert.deepEqual(after.schedules[id].listening,data.schedules[id].listening)
  assert.equal(after.reviewHistory[0].assisted,true)
  const errorKey='production:'+id
  assert.equal(after.mistakes[errorKey].count,1)
  await click('Сегодня')
  await click(/Мои ошибки/)
  const due=await state()
  const at=Date.now()-100
  due.mistakes[errorKey].dueAt=at
  due.schedules[id].production.dueAt=at
  due.schedules[id].production.lastAt=at-600000
  await update(due)
  await click(/Разобрать сейчас/)
  await click('Сравнить с образцом')
  await click(/Вспомнил сам/)
  assert.equal((await state()).mistakes[errorKey].streak,1)
  await click('Фразы')
  await click('Собрать из слов')
  await p.locator('.tile-bank button').first().click()
  await click('Грамматика')
  await click('Начать урок')
  await click(/Закрепить пятью/)
  await p.locator('.grammar-choice-list button').nth(1).click()
  await click('Проверить')
  assert((await state()).mistakes['grammar:g01-choice'])
  await click('Фразы')
  assert.equal(await p.locator('.sentence-answer button').count(),1)
  await click('Сегодня')
  await click(/Ответить вслух/)
  await p.locator('.oral-practice').waitFor()
  await click('Сегодня')
  await click(/Описать фотографию/)
  await p.locator('.picture-library-card').first().click()
  await click(/С опорой/)
  await p.locator('.picture-step-strip button').nth(3).click()
  await p.locator('.picture-note-field textarea').fill('Test')
  await click('Сегодня')
  await click(/Описать фотографию/)
  assert.equal(await p.locator('.picture-note-field textarea').inputValue(), 'Test')
  await click('К режимам')
  await click(/Экзаменационный темп/)
  await click('Запустить таймер')
  await click('Записать и распознать ответ')
  await p.getByRole('button',{name:'Остановить запись'}).waitFor()
  await p.waitForFunction(()=>document.querySelector('.picture-timer')?.textContent.includes('4:58'))
  await click(/Завершить и перейти/)
  await p.locator('.picture-result-card').waitFor()
  await p.locator('.saved-recording audio').waitFor()
  await click('Сегодня')
  await click(/Мои данные/)
  const download=p.waitForEvent('download')
  await click(/Скачать резервную/)
  const file=await (await download).path()
  const buffer=await readFile(file)
  const input=p.locator('input[type=file]')
  await input.setInputFiles({name:'backup.json',mimeType:'application/json',buffer})
  await p.locator('.backup-confirm').waitFor()
  await p.evaluate(()=>localStorage.setItem('test-other-app','saved'))
  await Promise.all([p.waitForEvent('load'),click(/Заменить прогресс/)])
  assert.equal(await p.evaluate(()=>localStorage.getItem('test-other-app')),'saved')
  assert.deepEqual((await state()).schedules,JSON.parse(buffer).progress.schedules)
  await ctx.setOffline(true)
  await p.reload()
  await p.locator('.offline-banner').waitFor()
  await click('Сегодня')
  await click(/Описать фотографию/)
  await p.locator('.saved-recording audio').waitFor()
  assert(await p.locator('img').evaluate(i=>i.naturalWidth>0))
  assert(await p.evaluate(async()=> (await fetch('./audio/lod/haut1.m4a')).ok))
  await click('Темы')
  await click(/Устные темы/)
  assert.equal(await p.locator('.topic-card').count(),20)
  await click(/Лето и зима/)
  await click('Фразы по теме')
  const topic = p.getByLabel('Выбор темы')
  assert.equal(await topic.inputValue(),'seasons')
  await click('Собрать из слов')
  for (const id of ['clothes','housework','health','transport','work','reading','personal','music','hobbies','travel','family','seasons']) {
    await topic.selectOption(id)
    assert((await p.locator('.sentence-question p').innerText()).length > 5)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await click('Темы')
  await click('Лексика по теме')
  assert.equal(await topic.inputValue(),'seasons')
  assert(await p.evaluate(async()=> (await fetch('./audio/lod/wanter1.m4a')).ok))
  await click('Сегодня')
  await p.locator('.topic-preview').filter({hasText:'Транспорт'}).click()
  assert.equal(await topic.inputValue(),'transport')
  assert.deepEqual(errors,[])
  console.log('Mobile Chrome: independent FSRS, mistakes, grammar, drafts, speech timer, audio, backup and offline subpath passed')
} finally {
  await browser.close()
  await server.close()
}

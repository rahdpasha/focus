import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
const url = process.env.FOCUS_TEST_URL || 'http://127.0.0.1:4175'
try {
  for (const [width, theme] of [[320, 'dark'], [1280, 'light'], [390, 'green']]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(theme => {
      if (localStorage.getItem('qa-progress-seeded')) return
      localStorage.setItem('qa-progress-seeded', '1')
      localStorage.setItem('focus-settings', JSON.stringify({ theme, language: 'en', soundEnabled: false, autoStartBreak: false }))
      localStorage.setItem('focus-subjects', JSON.stringify([{ id: 'books', name: 'Books', color: '#15804a' }, { id: 'english', name: 'English', color: '#365abc' }]))
      localStorage.setItem('focus-routine-items', JSON.stringify(['Atomic Habits', 'Second book'].map((title, i) => ({
        id: 'book-' + i, title, subjectId: 'books', createdAt: new Date().toISOString(), enabled: true,
        targetMinutes: 25, daysOfWeek: [0,1,2,3,4,5,6], rotationOrder: i, mode: 'fixed',
      }))))
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      localStorage.setItem('focus-activity-progress', JSON.stringify([{ id: 'prior', subjectId: 'books', routineItemId: 'book-0',
        createdAt: yesterday.toISOString(), stoppedAt: 'Chapter 11', nextStep: 'Chapter 12', note: '' }]))
    }, theme)
    await page.goto(url)
    const action = name => page.getByRole('button', { name, exact: true })
    const dialog = page.getByRole('dialog')
    const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key)
    const choose = async name => {
      await action('Choose activity').click()
      await dialog.getByRole('button',{name:new RegExp(name)}).click()
    }
    const timerKey = 'focus.activeTimer.v1:local'
    await choose('Atomic Habits')
    await page.getByText('Yesterday', { exact: true }).waitFor()
    await action('Start focus').click()
    const started = await read(timerKey)
    await action('Done for Today').click()
    assert.equal((await read(timerKey)).timerEndAt, started.timerEndAt)
    await action('Cancel').click()
    assert.equal((await read(timerKey)).isStudying, true)
    await page.reload()
    await action('Pause').waitFor()
    await page.locator('.activity-picker-trigger').getByText('Atomic Habits').waitFor()

    // Let two focus cycles expire with a break in between. Both should log without opening a form.
    async function expire() {
      await page.evaluate(key => {
        const timer = JSON.parse(localStorage.getItem(key))
        timer.timerEndAt = Date.now() - 1000
        if (timer.mode === 'focus') timer.sessionStartedAt = Date.now() - (timer.focusDuration + 1) * 1000
        timer.timeRemaining = 1
        localStorage.setItem(key, JSON.stringify(timer))
      }, timerKey)
      await page.reload()
    }
    await expire()
    await page.locator('.timer-v5-complete').waitFor()
    assert.equal(await dialog.count(), 0)
    await page.getByRole('button', { name: /take.*break/i }).click()
    await page.getByRole('button', { name: /start break/i }).click()
    await expire()
    await action('Start focus').click()
    await expire()
    await page.locator('.timer-v5-complete').waitFor()
    await action('Done for Today').click()
    assert.equal(await action('Save & finish').isDisabled(), true)
    await dialog.getByLabel('Stopped at').fill('Chapter 12')
    await dialog.getByLabel('Continue next time').fill('Chapter 13')
    await dialog.getByText('Optional note').click()
    await dialog.getByLabel('Note', { exact: true }).fill('Review the four laws.')
    await action('Save & finish').evaluate(button => { button.click(); button.click() })
    await page.locator('.activity-resume').getByText('Chapter 13').waitFor()
    const records = await read('focus-activity-progress')
    const sessions = await read('focus-sessions')
    assert.equal(records.length, 2)
    assert.equal(sessions.length, 2)
    assert.equal(records[0].sessionId, sessions[0].id)
    assert.equal(records[0].routineItemId, 'book-0')
    assert.equal(records[0].note, 'Review the four laws.')
    assert.equal((await read(timerKey)).completedFocusSessions, 0)
    await action('Progress history').click()
    await dialog.locator('li').nth(1).getByRole('button', { name: 'Edit' }).click()
    await dialog.getByLabel('Stopped at').fill('Chapter 11, page 85')
    await action('Save changes').click()
    await dialog.getByText('Chapter 11, page 85').waitFor()
    await action('Close').click()
    await choose('Second book')
    assert.equal(await page.locator('.activity-resume').count(), 0)
    await action('Done for Today').click()
    await dialog.getByLabel('Continue next time').fill('Page 9')
    await action('Save & finish').click()
    assert.equal(await page.locator('.activity-resume').getByText('Chapter 13').count(), 0)
    await page.reload()
    await page.locator('.activity-resume').getByText('Page 9').waitFor()
    await choose('Atomic Habits')
    await page.locator('.activity-resume').getByText('Chapter 13').waitFor()
    await action('Done for Today').click()
    await action('Finish without saving progress').click()
    assert.equal((await read('focus-activity-progress')).length, 3)
    if (width === 1280) {
      await page.clock.install()
      await action('Start focus').click()
      await page.clock.fastForward(30_000)
      await action('Pause').click()
      await action('Done for Today').click()
      await page.clock.fastForward(20_000)
      await dialog.getByLabel('Stopped at').fill('Chapter 14')
      await action('Save & finish').click()
      const earlySessions = await read('focus-sessions')
      assert.equal(earlySessions.length, 3)
      assert.ok(earlySessions[0].actualDuration >= 30 && earlySessions[0].actualDuration < 35)
      assert.ok(earlySessions[0].totalPausedSeconds >= 20)
      assert.equal((await read('focus-activity-progress'))[0].sessionId, earlySessions[0].id)
      assert.equal((await read(timerKey)).completedFocusSessions, 0)

      await page.locator('.calm-nav').getByRole('button', { name: 'Settings' }).click()
      await action('Account').click()
      const exporting = page.waitForEvent('download')
      await action('Export data').click()
      const download = await exporting
      const stream = await download.createReadStream()
      const chunks = []
      for await (const chunk of stream) chunks.push(chunk)
      const backup = JSON.parse(Buffer.concat(chunks))
      assert.equal(backup.progressEntries.length, 4)
      const input = page.locator('input[type=file]').last()
      const importBackup = async data => {
        page.once('dialog', message => message.accept())
        await input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
        await page.waitForFunction(count => JSON.parse(localStorage.getItem('focus-activity-progress')).length === count, data.progressEntries?.length ?? 0)
      }
      const oldBackup = { ...backup, version: 7 }
      delete oldBackup.progressEntries
      await importBackup(oldBackup)
      await importBackup(backup)
      await page.locator('.calm-nav').getByRole('button', { name: 'Focus', exact: true }).click()
      await page.locator('.activity-resume').getByText('Chapter 14').waitFor()
    }
    await page.evaluate(() => {
      const settings = JSON.parse(localStorage.getItem('focus-settings'))
      localStorage.setItem('focus-settings', JSON.stringify({ ...settings, language: 'ku' }))
    })
    await page.reload()
    await page.getByRole('button', { name: 'بۆ ئەمڕۆ تەواوم کرد' }).click()
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
    const fits = await dialog.evaluate(d => d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= innerWidth)
    assert.ok(fits, 'RTL editor fits at ' + width)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    assert.deepEqual(errors, [])
    await page.close()
    console.log('PASS activity progress, two cycles, editing, persistence, and RTL at ' + width + 'px in ' + theme)
  }
} finally { await browser.close() }

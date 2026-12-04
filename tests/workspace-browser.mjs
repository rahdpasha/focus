import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium, webkit } from 'playwright'

mkdirSync('mobile-qa-artifacts', { recursive: true })
const scenarios = [
  [webkit, 'iphone', 390, 844], [webkit, 'landscape', 844, 390],
  [chromium, 'android', 360, 800], [webkit, 'tablet', 820, 1180],
  [chromium, 'desktop', 1366, 900],
]
for (const [engine, name, width, height] of scenarios) {
  const browser = await engine.launch()
  try {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:name !== 'desktop',reducedMotion:'reduce'})
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('http://127.0.0.1:4175/')
    const dock = page.getByRole('navigation',{name:'Main navigation'})
    const button = (scope,label) => scope.getByRole('button',{name:label,exact:true})
    const fit = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),name+' overflow')
    await button(dock,'Plan').click()
    await page.locator('.plan-v4-tabs').getByRole('button',{name:'Routine',exact:true}).click()
    await page.locator('.routine-create summary').click()
    await page.getByLabel('Routine name').fill('Networks lab')
    await page.getByLabel('Routine target minutes').fill('35')
    await button(page,'Add routine').click()
    await page.locator('.routine-config-title').filter({hasText:'Networks lab'}).waitFor()
    await fit()
    await page.locator('.routine-schedule summary').first().click()
    await page.getByLabel('Recovery window for Networks lab').selectOption('2')
    await button(dock,'Focus').click()
    await button(page,'Choose activity').click()
    const dialog=page.getByRole('dialog')
    await dialog.getByLabel('Search activities').fill('networks')
    await dialog.getByRole('button',{name:/Networks lab/}).click()
    await page.locator('.activity-picker-trigger').getByText('Networks lab').waitFor()
    await page.getByText('Sound & notes',{exact:true}).click()
    await page.getByLabel('Session note',{exact:true}).fill('Reviewed routing')
    await button(page,'Choose activity').click()
    await dialog.getByLabel('Search activities').fill('English')
    await button(dialog,'English').click()
    assert.equal(await page.getByLabel('Session note',{exact:true}).inputValue(),'')
    await button(page,'Choose activity').click()
    await dialog.getByRole('button',{name:/Networks lab/}).click()
    assert.equal(await page.getByLabel('Session note',{exact:true}).inputValue(),'Reviewed routing')
    await page.getByText('Sound & notes',{exact:true}).click()
    await button(page,'Start focus').click()
    await button(page,'Pause').click()
    await button(page,'Resume').click()
    // A focus log is created once at least one second of studying has elapsed.
    await page.waitForFunction(() => {
      const timer = JSON.parse(localStorage.getItem('focus.activeTimer.v1:local') || 'null')
      return timer?.sessionStartedAt && Date.now() - new Date(timer.sessionStartedAt).getTime() >= 1500
    })
    await button(page,'Done for Today').click()
    await dialog.getByLabel('Continue next time').fill('Exercise 7')
    await button(dialog,'Save & finish').click()
    await page.reload()
    await page.locator('.activity-resume').getByText('Exercise 7').waitFor()
    const log = await page.evaluate(() => {
      const routine = JSON.parse(localStorage.getItem('focus-routine-items')).find(item => item.title === 'Networks lab')
      const session = JSON.parse(localStorage.getItem('focus-sessions')).find(item => item.routineItemId === routine.id)
      return { recovery: routine.recoveryDays, notes: session?.notes }
    })
    assert.deepEqual(log, { recovery: 2, notes: 'Reviewed routing' })
    await fit()
    await page.screenshot({path:'mobile-qa-artifacts/workspace-'+name+'.png',animations:'disabled'})
    if (name === 'landscape') {
      const rect = await button(page,'Start focus').boundingBox()
      assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= height, 'Start is visible in landscape')
    }
    await button(page,'Choose activity').focus()
    await page.keyboard.press('Enter')
    await dialog.waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await dialog.count(),0)
    assert.ok(await button(page,'Choose activity').evaluate(b => b === document.activeElement))
    await button(dock,'Progress').click()
    await button(page,'History').click()
    await fit()
    await button(page,'League').click()
    await page.locator('.league-v4-signed-out').waitFor()
    await button(dock,'Plan').click()
    await page.locator('.plan-v4-tabs').getByRole('button',{name:'AI Advisor'}).click()
    await page.getByLabel('Ask the FOCUS Advisor').fill('What should I study?')
    await page.locator('.advisor-examples summary').click()
    await page.locator('.advisor-quick-prompts button').first().click()
    await fit()
    await button(dock,'Focus').click()
    await button(page,'Choose activity').click()
    await button(dialog,'Add subject').click()
    await dialog.getByLabel('Subject name').fill('English')
    assert.ok(await button(dialog,'Add subject').isDisabled())
    await dialog.getByLabel('Subject name').fill('Art history')
    await button(dialog,'Add subject').click()
    await page.locator('.activity-picker-trigger').getByText('Art history').waitFor()
    await button(dock,'Settings').click()
    await page.getByRole('combobox').filter({has:page.locator('option[value="ku"]')}).selectOption('ku')
    await page.waitForFunction(() => document.documentElement.dir === 'rtl')
    await page.reload()
    await page.getByRole('navigation',{name:'ڕێنیشاندەری سەرەکی'}).waitFor()
    await fit()
    assert.deepEqual(errors,[])
    console.log('PASS routine, activity lookup, scoped session notes, timer, saved progress, keyboard, history, League and Advisor on '+name+' using '+engine.name())
  } finally { await browser.close() }
}

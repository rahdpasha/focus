import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch()
try {
  for (const [width, theme] of [
    [320, 'dark'],
    [1280, 'light'],
    [390, 'green'],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript((theme) => {
      if (localStorage.getItem('qa-goals-seeded')) return
      localStorage.setItem('qa-goals-seeded', '1')
      localStorage.setItem(
        'focus-settings',
        JSON.stringify({ theme, language: 'en', soundEnabled: false }),
      )
      localStorage.setItem(
        'focus-subjects',
        JSON.stringify([
          { id: 'books', name: 'Books', color: '#15804a' },
          { id: 'uni', name: 'University', color: '#365abc' },
        ]),
      )
      localStorage.setItem(
        'focus-routine-items',
        JSON.stringify(
          ['atomic', 'other'].map((id, i) => ({
            id,
            title: i ? 'Second book' : 'Atomic Habits',
            subjectId: 'books',
            enabled: true,
            targetMinutes: 25,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            rotationOrder: i,
            mode: 'fixed',
            createdAt: new Date().toISOString(),
          })),
        ),
      )
    }, theme)
    await page.goto(process.env.FOCUS_TEST_URL || 'http://127.0.0.1:4175')
    const button = (scope, name) => scope.getByRole('button', { name, exact: true })
    const dialog = page.getByRole('dialog')
    const manager = page.locator('.goal-manager')
    const featured = page.locator('.timer-goal')
    const current = 'Finish Atomic Habits'
    const row = manager
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: current, exact: true }) })
    await button(page, 'Manage goals').click()
    await button(manager, 'Add goal').click()
    await manager.getByLabel('Goal name').fill('Practice English')
    await button(manager, 'Save goal').click()
    await manager.getByText('No deadline').waitFor()
    await button(manager, 'Add goal').click()
    await manager.getByLabel('Goal name').fill(' Practice English ')
    assert.equal(await button(manager, 'Save goal').isDisabled(), true)
    await manager.getByLabel('Goal name').fill(current)
    await manager.getByLabel('Link to an activity').selectOption(JSON.stringify(['books', 'atomic']))
    await manager.getByText('Track an amount', {exact:true}).click()
    await manager.getByLabel('Measure progress').selectOption('chapters')
    await manager.getByLabel('Total target').fill('20')
    await button(manager, 'In one week').click()
    const week = await manager.getByLabel('Deadline (optional)').inputValue()
    await button(manager, 'Save goal').evaluate((el) => {
      el.click()
      el.click()
    })
    await row.getByText('Target · 20 chapters').waitFor()
    assert.equal(await row.getByRole('progressbar').count(), 0)
    await manager.getByLabel('Filter by subject').selectOption('uni')
    await manager.getByText('No active goals here.').waitFor()
    await manager.getByLabel('Filter by subject').selectOption('')
    await manager.getByLabel('Find a goal').fill('atomic')
    assert.equal(await manager.locator('article:visible').count(), 1)
    if (!(await row.locator('.goal-options').getAttribute('open') !== null)) await row.locator('.goal-options summary').click()
    await button(row, 'Edit').click()
    await button(manager, 'In one month').click()
    const month = await manager.getByLabel('Deadline (optional)').inputValue()
    assert.ok(month > week)
    await button(manager, 'Save goal').click()
    await button(row, 'Open activity').click()
    await page.locator('.activity-picker-trigger').getByText('Atomic Habits').waitFor()
    await button(page, 'Done for Today').click()
    await dialog.getByLabel('Chapters completed so far').fill('12')
    await dialog.getByLabel('Continue next time').fill('Chapter 13')
    await button(dialog, 'Save & finish').click()
    await featured.getByText('12 of 20 chapters').waitFor()
    assert.equal(await featured.locator('time').getAttribute('datetime'), month)
    await page.reload()
    await featured.getByText('12 of 20 chapters').waitFor()
    await page.locator('.activity-resume').getByText('Chapter 13').waitFor()
    await button(page, 'Edit stopping point').click()
    await dialog.getByLabel('Chapters completed so far').fill('13')
    await dialog.getByLabel('Continue next time').fill('Chapter 14')
    await button(dialog, 'Save changes').click()
    await featured.getByText('13 of 20 chapters').waitFor()
    if (width === 1280) {
      await page.evaluate(async () => {
        const { localStorageStore, saveAccountSnapshot } = await import('/src/storage/localStorage.ts')
        saveAccountSnapshot('qa-reader', localStorageStore.load())
      })
      await page.reload()
      const accounts = await page.evaluate(async () => {
        const { loadAccountSnapshot } = await import('/src/storage/localStorage.ts')
        const account = loadAccountSnapshot('qa-reader')
        const goal = account.advancedGoals.find(item => item.routineItemId === 'atomic')
        return [loadAccountSnapshot('qa-other'), goal.measure.total, goal.deadline, account.progressEntries[0].counts.chapters]
      })
      assert.deepEqual(accounts, [null, 20, month, 13])
    }
    await button(page,'Choose activity').click()
    await dialog.getByRole('button',{name:/Second book/}).click()
    assert.equal(await featured.count(), 0)
    await page.locator('.goal-overview').getByText('Chapter 14').waitFor()
    await button(page, 'Manage goals').click()
    if (await row.locator('.goal-options').getAttribute('open') === null) await row.locator('.goal-options summary').click()
    await button(row, 'Complete').click()
    assert.equal(await row.isVisible(), false)
    await manager.locator('.goal-archive summary').click()
    if (await row.locator('.goal-options').getAttribute('open') === null) await row.locator('.goal-options summary').click()
    await button(row, 'Reopen').click()
    await row.waitFor()
    assert.equal(await row.locator('time').getAttribute('datetime'), month)
    if (!(await row.locator('.goal-options').getAttribute('open') !== null)) await row.locator('.goal-options summary').click()
    await button(row, 'Edit').click()
    await button(manager, 'Clear date').click()
    await button(manager, 'Save goal').click()
    await row.getByText('No deadline').waitFor()
    await page.evaluate(() => {
      const settings = JSON.parse(localStorage.getItem('focus-settings'))
      localStorage.setItem('focus-settings', JSON.stringify({ ...settings, language: 'ku' }))
    })
    await page.reload()
    await button(page, 'ڕێکخستنی ئامانجەکان').click()
    await button(manager, 'زیادکردنی ئامانج').click()
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
    const fits = await manager.locator('form').evaluate((form) => {
      const r = form.getBoundingClientRect()
      return r.left >= 0 && r.right <= innerWidth + 1 && form.scrollWidth <= form.clientWidth + 1
    })
    assert.ok(fits, 'RTL goal form fits at ' + width)
    assert.deepEqual(errors, [])
    await page.close()
    console.log(
      'PASS goals, dates, confirmed progress, editing, completion and RTL at ' +
        width +
        'px in ' +
        theme,
    )
  }
} finally {
  await browser.close()
}

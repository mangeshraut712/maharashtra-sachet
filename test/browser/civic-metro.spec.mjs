import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('judge path: home to Metro demo to explanation and Marathi', async ({ page }) => {
  await page.goto('/?demo=1')
  await page.locator('#metroEntry').click()
  await expect(page).toHaveURL(/\/metro\?demo=1/)
  await expect(page.locator('#metroDemoBanner')).toContainText('DEMO / sample data')
  await expect(page.locator('#metroStations button')).toHaveCount(16)
  await expect(page.locator('#metroFeed article')).toHaveCount(1)
  await expect(page.locator('#metroFeed')).toContainText('Marunji water service notice')
  await expect(page.locator('#metroFeed')).not.toContainText('Sindhudurg')
  await expect(page.locator('#metroPrecision')).toContainText('District-alias precision only')
  await page.getByRole('button', { name: 'Ramwadi', exact: true }).click()
  await expect(page.locator('#metroSelection')).toContainText('Ramwadi → Pune district')
  await expect(page.locator('#metroFeed article')).toHaveCount(1)
  await page.getByRole('link', { name: /Explain in plain words/ }).click()
  await expect(page).toHaveURL(/\/explain\?demo=1$/)
  await expect(page.locator('#explainDemoBanner')).toBeVisible()
  await expect(page.locator('#alertText')).toHaveValue(/DEMO \/ SAMPLE DATA/)
  await expect(page.locator('#explainResult')).toBeVisible()
  await expect(page.locator('#fallbackNote')).toContainText('not configured')
  await page.getByRole('button', { name: 'मराठी', exact: true }).click()
  await expect(page.locator('#langBlocks [lang="mr"]')).toBeVisible()
  await expect(page.locator('#langBlocks [lang="en"]')).toBeHidden()
  await expect(page.locator('#langBlocks [lang="mr"]')).toContainText('सूचनेत')
  await expect(page.locator('#explainDemoBanner')).toBeVisible()
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(axe.violations.map(v => v.id)).toEqual([])
})

test('Metro unavailable feed retains demo entry and cannot imply an all-clear', async ({ page }) => {
  await page.route('**/api/meta', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ environment: 'production' }) }))
  await page.route('**/api/alerts?**', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Relay unavailable"}' }))
  await page.goto('/metro')
  await expect(page.locator('#metroStatus')).toContainText('Relay unavailable')
  await expect(page.locator('#metroDemoBanner')).toBeHidden()
  await expect(page.locator('#metroDemoLink')).toBeVisible()
  await expect(page.locator('#metroSafety')).toContainText('not an all-clear')
  await expect(page.locator('#metroFeed article')).toHaveCount(0)
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(axe.violations.map(v => v.id)).toEqual([])
})

test('station bookmarks preserve demo mode and restore a single valid stop', async ({ page }) => {
  await page.goto('/metro?demo=1#station=ramwadi')
  const selected = page.locator('#metroStations [aria-pressed="true"]')
  await expect(selected).toHaveText('Ramwadi')
  await page.locator('.skip').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#metroAlerts')).toBeFocused()
  await expect(page).toHaveURL(/#station=ramwadi$/)
  await expect(selected).toHaveText('Ramwadi')
  await page.getByRole('button', { name: 'Ideal Colony', exact: true }).click()
  await expect(page).toHaveURL(/\/metro\?demo=1#station=ideal-colony$/)
  await expect(page.locator('#metroAlerts')).toBeFocused()
  await page.reload()
  await expect(selected).toHaveText('Ideal Colony')
  await expect(page.locator('#metroDemoBanner')).toBeVisible()
  await page.evaluate(() => { location.hash = 'station=unknown' })
  await expect(selected).toHaveText('Vanaz')
  await expect(page.locator('#metroLiveLink')).toHaveJSProperty('hash', '')
  await page.goBack()
  await expect(selected).toHaveText('Ideal Colony')
})

test('switching between sample and live views keeps the chosen stop in the fragment', async ({ page }) => {
  await page.route('**/api/meta*', route => route.fulfill({ json: { environment: 'production' } }))
  await page.route('**/api/alerts?**', route => route.fulfill({ status: 503, json: {} }))
  await page.goto('/metro#station=ramwadi')
  const selected = page.locator('#metroStations [aria-pressed="true"]')
  await expect(selected).toHaveText('Ramwadi')
  await page.locator('#metroDemoLink').click()
  await expect(page).toHaveURL(/\/metro\?demo=1#station=ramwadi$/)
  await expect(selected).toHaveText('Ramwadi')
  await expect(page.locator('#metroDemoBanner')).toBeVisible()

  await page.getByRole('button', { name: 'Ideal Colony', exact: true }).click()
  await page.locator('#metroLiveLink').click()
  await expect(page).toHaveURL(/\/metro#station=ideal-colony$/)
  await expect(selected).toHaveText('Ideal Colony')
  await expect(page.locator('#metroDemoBanner')).toBeHidden()
})

test('background refresh keeps focus on the same alert link without pulling it back', async ({ page }) => {
  await page.clock.install()
  await page.goto('/metro?demo=1')
  const link = page.locator('#metroFeed a.call-button')
  await expect(link).toBeVisible()
  await link.focus()

  const held = Promise.withResolvers()
  const release = Promise.withResolvers()
  await page.route('**/api/meta?*', async route => {
    held.resolve()
    await release.promise
    await route.continue()
  })
  try {
    await page.clock.fastForward(60_000)
    await held.promise
    await expect(link).toBeFocused()
    await page.locator('#metroLang').focus()
  } finally {
    release.resolve()
  }
  await expect(page.locator('#metroRefresh')).toBeEnabled()
  await expect(page.locator('#metroLang')).toBeFocused()

  await link.focus()
  const updated = page.waitForResponse('**/api/alerts?*')
  await page.clock.fastForward(60_000)
  await updated
  await expect(page.locator('#metroRefresh')).toBeEnabled()
  await expect(link).toBeFocused()
})

test('a removed alert returns focus to the bulletin instead of another link', async ({ page }) => {
  await page.clock.install()
  await page.goto('/metro?demo=1')
  await page.locator('#metroFeed a.call-button').focus()
  await page.route('**/api/alerts?*', async route => {
    const response = await route.fetch()
    const body = await response.json()
    for (const alert of body.alerts) alert.id += '-replacement'
    await route.fulfill({ response, json: body })
  })
  const updated = page.waitForResponse('**/api/alerts?*')
  await page.clock.fastForward(60_000)
  await updated
  await expect(page.locator('#metroRefresh')).toBeEnabled()
  await expect(page.locator('#metroFeed a.call-button')).toBeVisible()
  await expect(page.locator('#metroAlerts')).toBeFocused()
})

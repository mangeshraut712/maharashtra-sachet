import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/explain?demo=1')
  // Hold just the JSON step so a late response can still finish after a newer one.
  await page.evaluate(() => {
    const original = window.fetch
    window.replies = []
    window.fetch = (url, options) => {
      if (url !== '/api/explain') return original(url, options)
      const reply = Promise.withResolvers()
      window.replies.push(reply)
      return Promise.resolve({ ok: true, json: () => reply.promise })
    }
  })
})

async function finish(page, index, title) {
  await page.evaluate(([i, hazardType]) => {
    window.replies[i].resolve({ data: { hazardType } })
  }, [index, title])
}

test('only the latest sample can publish an explanation or finish loading', async ({ page }) => {
  await page.click('[data-sample=rain]')
  await page.click('[data-sample=heat]')
  await page.click('[data-sample=aqi]')
  await finish(page, 1, 'Heat')
  await expect(page.locator('#explainButton')).toBeDisabled()
  await expect(page.locator('#explainResult')).toBeHidden()
  await finish(page, 2, 'Air quality')
  await finish(page, 0, 'Rain')
  await expect(page.locator('#hazardType')).toHaveText('Air quality')
  await expect(page.locator('#explainButton')).toBeEnabled()
})

test('editing clears old results and protects a retry from an earlier failure', async ({ page }) => {
  await page.click('[data-sample=rain]')
  await finish(page, 0, 'Rain')
  await page.fill('#alertText', 'Second bulletin')
  await expect(page.locator('#explainResult')).toBeHidden()
  await page.click('#explainButton')
  await page.fill('#alertText', 'Third bulletin')
  await expect(page.locator('#explainButton')).toBeEnabled()
  await page.click('#explainButton')
  await finish(page, 2, 'Third')
  await page.evaluate(() => { window.replies[1].reject(new Error('Old request')) })
  await expect(page.locator('#hazardType')).toHaveText('Third')
  await expect(page.locator('#explainStatus')).toContainText('Explanation ready')
})

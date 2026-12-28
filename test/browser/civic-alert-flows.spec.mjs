import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function holdPlaceLookup(page) {
  const pending = Promise.withResolvers()
  await page.route('**/api/locations?**', route => pending.resolve(route), { times: 1 })
  await page.locator('#place').fill('Sawantwadi')
  await page.locator('#locationForm button').click()
  return pending.promise
}

test.describe('main alert flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('#feed article').first()).toBeVisible()
    await page.locator('#demoReset').click()
    // The initial feed can already show step zero while Reset is still refreshing.
    await expect(page.locator('#demoStatus')).toContainText('Demo step 0 loaded')
    await expect(page.locator('#feed')).toContainText('Marunji water service notice')
    await expect(page.locator('#feed article')).toHaveCount(2)
  })

  test('situation, category and region filters keep silence from reading as an all-clear', async ({ page }) => {
    await page.locator('#kind').selectOption('water')
    await expect(page.locator('#feed article')).toHaveCount(1)
    await expect(page.locator('#feed')).toContainText('Marunji water service notice')
    await expect(page.locator('#mapSummary')).toContainText('Pune')
    await expect(page.locator('#mapSummary')).not.toContainText('Sindhudurg')

    await page.locator('#resetBtn').click()
    await page.locator('#region').selectOption('konkan')
    await expect(page.locator('#district')).toHaveValue('')
    await expect(page.locator('#feed article')).toHaveCount(1)
    await expect(page.locator('#feed')).toContainText('Sindhudurg road advisory')

    await page.locator('#weaClass').selectOption('WEATHER_ADVISORY')
    await expect(page.locator('#feed .empty')).toContainText(/not an all-clear|do not mean there is no danger/i)
    await expect(page.locator('#feed article')).toHaveCount(0)
    await expect(page.locator('#mapSummary')).toContainText(/not an all-clear/i)

    await page.locator('#resetBtn').click()
    await expect(page.locator('#kind')).toHaveValue('')
    await expect(page.locator('#weaClass')).toHaveValue('')
    await expect(page.locator('#feed article')).toHaveCount(2)

    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(axe.violations.map((violation) => violation.id)).toEqual([])
  })

  test('district chip keyboard selection focuses the bulletin', async ({ page }) => {
    const pune = page.getByRole('button', { name: /Pune:.*relayed active alerts/i })
    await pune.focus()
    await pune.press('Enter')
    await expect(page.locator('#alerts')).toBeFocused()
    await expect(page.locator('#district')).toHaveValue('pune')
    await expect(page.locator('#feed article')).toHaveCount(1)
    await expect(page.locator('#feed')).toContainText('Sample instructions')
    const source = page.getByRole('link', { name: /Official portal \(not the source of this sample\)/i })
    await expect(source).toHaveAttribute('href', 'https://sachet.ndma.gov.in/')
    await expect(source).toHaveAttribute('target', '_blank')
    await expect(source).toHaveAccessibleName(/opens in a new tab/i)
  })

  test('metadata refresh selects the all option for removed filters and keeps valid ones', async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.locator('#region').selectOption('konkan')
    await page.locator('#kind').selectOption('water')
    await page.locator('#weaClass').selectOption('WEATHER_ADVISORY')
    await expect(page.locator('#feed article')).toHaveCount(0)

    const meta = await (await page.request.get('/api/meta')).json()
    await page.route('**/api/meta', route => route.fulfill({
      json: {
        ...meta,
        situationKinds: meta.situationKinds.filter(row => row.id !== 'water'),
        weaClasses: meta.weaClasses.filter(row => row.id !== 'WEATHER_ADVISORY'),
      },
    }))
    await page.locator('#refreshBtn').click()
    await expect(page.locator('#refreshBtn')).toBeEnabled()
    await expect(page.locator('#region')).toHaveValue('konkan')
    await expect(page.locator('#applied button')).toHaveCount(1)
    await expect(page.locator('#feed')).toContainText('Sindhudurg road advisory')
    expect(errors).toEqual([])
    await expect(page.locator('#kind option:checked')).toHaveText('All situations')
    await expect(page.locator('#weaClass option:checked')).toHaveText('All categories')
  })

  test('refresh keeps the bulletin and the status control outside the live region', async ({ page }) => {
    await expect(page.locator('#connectionStatus')).toHaveAttribute('role', 'status')
    await expect(page.locator('#connectionStatus button')).toHaveCount(0)
    await page.locator('#refreshBtn').evaluate((button) => button.focus({ focusVisible: true }))
    await expect(page.locator('#refreshBtn')).toHaveCSS('outline-color', 'rgb(27, 27, 27)')
    await page.locator('#refreshBtn').click()
    await expect(page.locator('#refreshBtn')).toBeEnabled()
    await expect(page.locator('#feed article')).toHaveCount(2)
    await expect(page.locator('#connectionText')).not.toContainText(/Relay unavailable|Connecting/i)
    await expect(page.locator('#langBtn')).toHaveAccessibleName(/मराठी/)
    await page.locator('#langBtn').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'mr')
    await expect(page.locator('#langBtn')).toHaveAccessibleName(/English/)
    await expect(page.locator('#feed')).toContainText('मारुंजी')
    await expect(page.getByRole('link', { name: /अधिकृत पोर्टल/ }).first()).toHaveAccessibleName(/नवीन टॅब/)
  })

  test('language changes keep both district choices and the selected place without refetching', async ({ page }) => {
    let requests = 0
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/api/locations') requests++
    })
    await page.locator('#place').fill('Navi Mumbai')
    await page.locator('#locationForm button').click()
    const results = page.locator('#placeResults')
    await expect(results.locator('button')).toHaveCount(2)
    await page.locator('#langBtn').click()
    await expect(results).toContainText('रायगड')
    await expect(results).toContainText('ठाणे')
    await expect(page.locator('#district')).toHaveValue('')
    await results.getByRole('button', { name: /ठाणे/ }).click()
    await expect(page.locator('#placeStatus')).toContainText('जिल्हा स्तरावरील')
    await page.locator('#langBtn').click()
    await expect(page.locator('#district')).toHaveValue('thane')
    await expect(page.locator('#placeStatus')).toContainText('exact village/ward coverage is not verified')
    await expect(page.locator('#place')).toHaveAttribute('aria-describedby', 'placeNote placeStatus')
    expect(requests).toBe(1)
    await page.locator('#resetBtn').click()
    await page.locator('#langBtn').click()
    await expect(results).toBeEmpty()
  })

  test('language changes keep pending and failed place searches accessible', async ({ page }) => {
    const route = await holdPlaceLookup(page)
    await page.locator('#langBtn').click()
    const input = page.locator('#place')
    const status = page.locator('#placeStatus')
    await expect(status).toContainText('जिल्हे शोधत')
    await route.fulfill({ status: 503, json: { error: 'Synthetic outage' } })
    await expect(status).toContainText('ठिकाण शोध उपलब्ध नाही')
    await page.locator('#langBtn').click()
    await expect(status).toContainText('Place search is unavailable')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await input.fill('Pune')
    await page.locator('#langBtn').click()
    await expect(page.locator('#placeResults')).toBeEmpty()
    await expect(input).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('place lookup survives situation and category changes before and after results arrive', async ({ page }) => {
    const route = await holdPlaceLookup(page)
    await page.locator('#kind').selectOption('water')
    await page.locator('#weaClass').selectOption('WEATHER_ADVISORY')
    await expect(page.locator('#placeStatus')).toContainText('Finding district matches')
    await route.continue()
    const match = page.locator('#placeResults button').first()
    await expect(match).toContainText(/sawantwadi/i)
    await page.locator('#kind').selectOption('')
    await page.locator('#weaClass').selectOption('')
    await match.click()
    await expect(page.locator('#district')).toHaveValue('sindhudurg')
    await expect(page.locator('#feed')).toContainText('Sindhudurg road advisory')
  })

  test('a late lookup cannot replace an edited query or a newer district choice', async ({ page }) => {
    for (const change of ['query', 'district']) {
      const route = await holdPlaceLookup(page)
      if (change === 'query') await page.locator('#place').fill('Pune')
      else await page.locator('#district').selectOption('pune')
      await expect(page.locator('#placeResults')).toBeEmpty()
      const response = page.waitForResponse(route.request().url())
      await route.continue()
      await (await response).finished()
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await expect(page.locator('#placeResults')).toBeEmpty()
      await expect(page.locator('#place')).toHaveValue(change === 'query' ? 'Pune' : '')
      await expect(page.locator('#district')).toHaveValue(change === 'query' ? '' : 'pune')
    }
  })

  test('place search announces a district match without treating it as a village boundary', async ({ page }) => {
    await page.locator('#place').fill('Sawantwadi')
    await page.locator('#locationForm').getByRole('button', { name: 'Find place' }).click()
    await expect(page.locator('#placeStatus')).toContainText(/district matches/i)
    await page.locator('#placeResults button').first().click()
    await expect(page.locator('#district')).toHaveValue('sindhudurg')
    await expect(page.locator('#placeStatus')).toContainText(/not verified/i)
    await expect(page.locator('#feed article')).toHaveCount(1)
    await expect(page.locator('#feed')).toContainText('Sindhudurg road advisory')
  })
})

test('map bundle stays deferred until the map is near the viewport', async ({ page }) => {
  const mapAssets = []
  page.on('request', (request) => {
    if (request.url().includes('maplibre')) mapAssets.push(new URL(request.url()).pathname)
  })
  await page.setViewportSize({ width: 390, height: 420 })
  await page.goto('/')
  await expect(page.locator('#connectionText')).not.toContainText('Connecting')
  expect(mapAssets).toEqual([])
  await page.locator('#alertMap').scrollIntoViewIfNeeded()
  await expect.poll(() => mapAssets.length).toBeGreaterThan(0)
})

test('bulletin shortcuts follow the district and clear one filter at a time', async ({ page }) => {
  await page.goto('/?demo=1')
  await page.locator('#demoReset').click()
  const water = page.locator('[data-filter-key="situation-water"]')
  await expect(water).toContainText('1')
  await water.click()
  await expect(page.locator('#kind')).toHaveValue('water')
  await expect(water).toBeFocused()
  await expect(page.locator('#feed article')).toHaveCount(1)
  await page.locator('#district').selectOption('sindhudurg')
  await expect(page.locator('#feed .empty')).toBeVisible()
  await expect(water).toHaveCount(0)
  await page.locator('#langBtn').click()
  await page.locator('#applied [data-filter-key="kind"]').click()
  await expect(page.locator('#district')).toHaveValue('sindhudurg')
  await expect(page.locator('#feed article')).toHaveCount(1)
  await page.locator('#applied [data-filter-key="district"]').click()
  await expect(page.locator('#feed article')).toHaveCount(2)
  await expect(page.locator('#applied button')).toHaveCount(0)
  await expect(page.locator('#notifyBtn')).toBeDisabled()
})

test('an explicit district outside the previous region takes precedence', async ({ page }) => {
  await page.goto('/?demo=1')
  await page.locator('#demoReset').click()
  await page.locator('#region').selectOption('konkan')
  await page.locator('#district').selectOption('pune')
  await expect(page.locator('#region')).toHaveValue('')
  await expect(page.locator('#applied button')).toHaveCount(1)
  await expect(page.locator('#feed')).toContainText('Marunji water service notice')
})

test('place selection waits for a usable district filter and can be retried without searching again', async ({ page }) => {
  const pending = Promise.withResolvers()
  await page.route('**/api/meta', route => pending.resolve(route), { times: 1 })
  await page.goto('/')
  const meta = await pending.promise
  let searches = 0
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/locations') searches++
  })
  await page.locator('#place').fill('Navi Mumbai')
  await page.locator('#locationForm button').click()
  const choice = page.locator('#placeResults').getByRole('button', { name: /Thane/ })
  await choice.click()
  await expect(page.locator('#district')).toHaveValue('')
  await expect(page.locator('#placeStatus')).toContainText('District filter unavailable')
  await page.locator('#langBtn').click()
  await expect(page.locator('#placeStatus')).toContainText('जिल्हा फिल्टर उपलब्ध नाही')
  await meta.continue()
  await expect(page.locator('#district option[value="thane"]')).toBeAttached()
  await page.locator('#placeResults').getByRole('button', { name: /ठाणे/ }).click()
  await expect(page.locator('#district')).toHaveValue('thane')
  await expect(page.locator('#placeStatus')).toContainText('जिल्हा स्तरावरील')
  expect(searches).toBe(1)
})

test('a refresh losing the selected district also clears the place confirmation', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#district option[value="thane"]')).toBeAttached()
  await page.locator('#place').fill('Navi Mumbai')
  await page.locator('#locationForm button').click()
  await page.locator('#placeResults').getByRole('button', { name: /Thane/ }).click()
  await expect(page.locator('#district')).toHaveValue('thane')
  await page.route('**/api/meta', async route => {
    const response = await route.fetch()
    const meta = await response.json()
    meta.districts = meta.districts.filter(district => district.id !== 'thane')
    await route.fulfill({ response, json: meta })
  })
  await page.locator('#refreshBtn').click()
  await expect(page.locator('#district')).toHaveValue('')
  await page.locator('#langBtn').click()
  await expect(page.locator('#placeResults')).toBeEmpty()
})

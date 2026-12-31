import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../web/analytics.js', import.meta.url), 'utf8')
const home = 'https://maharashtra-sachet.mangeshraut712.workers.dev/'
function load(url = home, browser = {}, storage = new Map()) {
  const scripts = []
  runInNewContext(source, {
    location: new URL(url),
    navigator: { userAgent: 'Mozilla/5.0', ...browser },
    localStorage: {
      setItem: (key, value) => storage.set(key, value),
      getItem: key => storage.get(key),
      removeItem: key => storage.delete(key),
    },
    document: {
      createElement: () => ({ dataset: {} }),
      head: { append: script => scripts.push(script) },
    },
  })
  return scripts
}

test('only anonymous production homepage navigation loads the beacon', () => {
  const scripts = load()
  assert.equal(scripts.length, 1)
  assert.equal(scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js')
  const config = JSON.parse(scripts[0].dataset.cfBeacon)
  assert.match(config.token, /^[a-f0-9]{32}$/)
  assert.equal(config.spa, false)
  for (const url of [home.replace('sachet.', 'sachet-staging.'), 'http://localhost/', home + '?demo=1', home + '?place=example', home + '#map', home + 'api/alerts']) {
    assert.deepEqual(load(url), [])
  }
})

test('skip automation, privacy signals and blocked storage', () => {
  for (const browser of [{ webdriver: true }, { globalPrivacyControl: true }, { doNotTrack: '1' }, { userAgent: 'Googlebot' }, { userAgent: 'HeadlessChrome' }, { userAgent: 'UptimeRobot' }]) {
    assert.deepEqual(load(home, browser), [])
  }
  assert.deepEqual(load(home, {}, { get() { throw Error('blocked') } }), [])
})

test('testing opt-out persists and reset does not count the settings visit', () => {
  const storage = new Map()
  assert.deepEqual(load(home + '?analytics=off', {}, storage), [])
  assert.deepEqual(load(home, {}, storage), [])
  assert.deepEqual(load(home + '?analytics=on', {}, storage), [])
  assert.equal(load(home, {}, storage).length, 1)
  assert.equal(storage.size, 0)
})

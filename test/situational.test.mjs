import test from 'node:test'
import assert from 'node:assert/strict'
import { assertAllowedUrl } from '../server/http.mjs'
import { fetchFiresInBbox, fetchMaharashtraQuakes, fetchMaharashtraFires, resetSituationalCache, buildSituationalSnapshot, situationalFailure } from '../server/situational.mjs'

function isUsgsEarthquakeQuery(value) {
  const url = assertAllowedUrl(String(value))
  return url.hostname === 'earthquake.usgs.gov'
}

test.beforeEach(() => resetSituationalCache())

test('USGS quakes are clipped to Maharashtra bbox', async () => {
  const geo = {
    features: [
      { geometry: { coordinates: [73.8, 18.5] } },
      { geometry: { coordinates: [68, 18] } },
    ],
  }
  const data = await fetchMaharashtraQuakes({
    fetch: async () => new Response(JSON.stringify(geo), { headers: { 'content-type': 'application/json' } }),
  })
  assert.equal(data.features.length, 1)
})

test('FIRMS without key reports disabled without network', async () => {
  const result = await fetchMaharashtraFires({ mapKey: '' })
  assert.equal(result.status, 'disabled')
})

test('substring USGS host in path does not match hostname allowlist', () => {
  assert.throws(
    () => isUsgsEarthquakeQuery('https://evil.example/earthquake.usgs.gov/fdsnws/event/1/query'),
    /Upstream URL not allowed/,
  )
})

test('buildSituationalSnapshot caches successful proxy payload', async () => {
  const fetch = async (url) => {
    if (isUsgsEarthquakeQuery(url)) {
      return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [76, 19] } }] }), {
        headers: { 'content-type': 'application/json' },
      })
    }
    throw new Error('unexpected fetch')
  }
  const first = await buildSituationalSnapshot({ enabled: true, firmsKey: '', fetch, now: 1_000 })
  const second = await buildSituationalSnapshot({ enabled: true, firmsKey: '', fetch: async () => { throw new Error('should cache') }, now: 2_000 })
  assert.equal(first.quakes.features.length, 1)
  assert.equal(second.quakes.features.length, 1)
})

test('situational cache is keyed by bbox and does not echo upstream secrets', async () => {
  let calls = 0
  const fetch = async () => {
    calls += 1
    return new Response(JSON.stringify({ features: [] }), { headers: { 'content-type': 'application/json' } })
  }
  const bboxA = { west: 72, south: 15, east: 81, north: 22 }
  const bboxB = { west: 70, south: 8, east: 78, north: 20 }
  await buildSituationalSnapshot({ enabled: true, firmsKey: '', fetch, now: 10_000, bbox: bboxA })
  await buildSituationalSnapshot({ enabled: true, firmsKey: '', fetch, now: 11_000, bbox: bboxB })
  assert.equal(calls, 2)
  const leaked = await buildSituationalSnapshot({
    enabled: true,
    firmsKey: 'super-secret-map-key',
    now: 20_000,
    bbox: bboxA,
    fetch: async () => { throw new Error('failed https://firms.example/csv/super-secret-map-key/VIIRS not-json') },
  })
  assert.equal(leaked.sources.usgs.error, 'unavailable')
  assert.doesNotMatch(JSON.stringify(leaked), /super-secret-map-key/)
  const parsed = await buildSituationalSnapshot({
    enabled: true,
    firmsKey: 'super-secret-map-key',
    now: 30_000,
    bbox: bboxB,
    fetch: async () => new Response('not-json super-secret-map-key', { headers: { 'content-type': 'application/json' } }),
  })
  assert.equal(parsed.sources.usgs.error, 'invalid_response')
  assert.doesNotMatch(JSON.stringify(parsed), /super-secret-map-key/)
  assert.equal(situationalFailure(Object.assign(new Error('USGS HTTP 503'), {}), []), 'USGS HTTP 503')
})

test('USGS query window is derived from the supplied clock, not the wall clock', async () => {
  let query
  await fetchMaharashtraQuakes({
    now: Date.parse('2026-01-15T12:00:00Z'),
    fetch: async (url) => {
      query = new URL(url).searchParams
      return new Response(JSON.stringify({ features: [] }), { headers: { 'content-type': 'application/json' } })
    },
  })
  assert.equal(query.get('starttime'), '2026-01-08')
  assert.equal(query.get('endtime'), '2026-01-15')
})

test('the abort reason fetchText uses for a timeout is reported as a timeout', () => {
  assert.equal(situationalFailure(new Error('Upstream timeout')), 'timeout')
  assert.equal(situationalFailure(new Error('Upstream request aborted')), 'timeout')
})

test('FIRMS CSV rows are clipped to the bbox and keep brightness', async () => {
  const csv = [
    'country_id,latitude,longitude,bright_ti4,instrument',
    'IND,18.5,73.8,320.1,VIIRS',
    'IND,10.0,70.0,310.0,VIIRS',
  ].join('\n')
  let requested
  const result = await fetchFiresInBbox({
    mapKey: 'test-key',
    bbox: { west: 72, south: 15, east: 80, north: 22 },
    fetch: async (url) => {
      requested = String(url)
      return new Response(csv, { headers: { 'content-type': 'text/csv' } })
    },
  })
  assert.equal(result.status, 'healthy')
  assert.equal(result.features.length, 1)
  assert.deepEqual(result.features[0].geometry.coordinates, [73.8, 18.5])
  assert.equal(result.features[0].properties.brightness, '320.1')
  assert.match(requested, /72,15,80,22/)
})

test('FIRMS header-only CSV is a healthy empty layer', async () => {
  const result = await fetchFiresInBbox({
    mapKey: 'test-key',
    fetch: async () => new Response('latitude,longitude,bright_ti4\n', { headers: { 'content-type': 'text/csv' } }),
  })
  assert.equal(result.status, 'healthy')
  assert.deepEqual(result.features, [])
})

test('FIRMS non-CSV responses fail the schema instead of reporting a healthy empty layer', async () => {
  await assert.rejects(
    fetchFiresInBbox({
      mapKey: 'test-key',
      fetch: async () => new Response('Invalid Map Key', { headers: { 'content-type': 'text/plain' } }),
    }),
    /FIRMS CSV schema/,
  )
  const snapshot = await buildSituationalSnapshot({
    enabled: true,
    firmsKey: 'test-key',
    now: 40_000,
    bbox: { west: 72, south: 15, east: 80, north: 22 },
    fetch: async (url) => {
      if (isUsgsEarthquakeQuery(url)) {
        return new Response(JSON.stringify({ features: [] }), { headers: { 'content-type': 'application/json' } })
      }
      return new Response('Invalid Map Key', { headers: { 'content-type': 'text/plain' } })
    },
  })
  assert.equal(snapshot.sources.usgs.status, 'healthy')
  assert.equal(snapshot.sources.firms.status, 'degraded')
  assert.equal(snapshot.sources.firms.error, 'unavailable')
})

test('a blank FIRMS response is missing the required CSV header', async () => {
  for (const body of ['', ' \n']) {
    resetSituationalCache()
    await assert.rejects(
      fetchFiresInBbox({
        mapKey: 'test-key',
        fetch: async () => new Response(body, { headers: { 'content-type': 'text/csv' } }),
      }),
      /FIRMS CSV schema/,
    )
    const snapshot = await buildSituationalSnapshot({
      enabled: true,
      firmsKey: 'test-key',
      now: 50_000,
      bbox: { west: 72, south: 15, east: 80, north: 22 },
      fetch: async (url) => isUsgsEarthquakeQuery(url)
        ? new Response(JSON.stringify({ features: [] }), { headers: { 'content-type': 'application/json' } })
        : new Response(body, { headers: { 'content-type': 'text/csv' } }),
    })
    assert.equal(snapshot.sources.usgs.status, 'healthy')
    assert.equal(snapshot.sources.firms.status, 'degraded')
    assert.equal(snapshot.sources.firms.error, 'unavailable')
  }
})

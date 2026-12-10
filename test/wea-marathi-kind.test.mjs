import test from 'node:test'
import assert from 'node:assert/strict'
import { situationKind } from '../server/wea.mjs'
import { parseCapAlert } from '../server/sachet.mjs'

test('Marathi headlines classify the same hazard kinds as English', () => {
  assert.equal(situationKind({ headlineMr: 'पुणे जिल्ह्यात मुसळधार पाऊस' }), 'rain')
  assert.equal(situationKind({ headlineMr: 'चक्रीवादळामुळे वादळी वारे' }), 'cyclone')
  assert.equal(situationKind({ headlineMr: 'नदीला पूर' }), 'flood')
})

test('a Marathi-only CAP alert gets its hazard kind at parse time', () => {
  const xml = `<alert><identifier>marathi-1</identifier><sender>agency</sender><sent>2026-09-05T10:00:00Z</sent><status>Actual</status><scope>Public</scope><msgType>Alert</msgType><info><language>mr-IN</language><headline>पुणे जिल्ह्यात मुसळधार पाऊस</headline></info></alert>`
  const alert = parseCapAlert(xml)
  assert.equal(alert.headlineMr, 'पुणे जिल्ह्यात मुसळधार पाऊस')
  assert.equal(alert.kind, 'rain')
})

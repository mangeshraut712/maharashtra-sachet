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

test('rain forecasts do not match parts of unrelated Marathi words', () => {
  for (const headlineMr of ['पूर्व भागात पाऊस', 'पूर्ण जिल्ह्यात पाऊस', 'आगामी पाऊस']) {
    assert.equal(situationKind({ headlineEn: 'Rain', headlineMr }), 'rain')
  }
  assert.equal(situationKind({ headlineMr: 'जंगलात आग' }), 'fire')
})

test('distinguishes district names from Marathi fire and flood forms', () => {
  for (const district of ['नागपूर', 'कोल्हापूर']) {
    assert.equal(situationKind({ event: 'Heavy rainfall', headlineMr: district + ' जिल्ह्यात मुसळधार पाऊस' }), 'rain')
  }
  for (const headlineMr of ['पूरस्थिती', 'महापूर', 'पुराचा धोका', 'पूरग्रस्त भाग', 'पुराच्या पाण्यात वाढ', 'पूराच्या पाण्यात वाढ', 'पुराला सुरुवात', 'पूराला सुरुवात', 'पूरबाधित भाग', 'पूरपरिस्थिती']) {
    assert.equal(situationKind({ headlineMr }), 'flood')
  }
  for (const headlineMr of ['आगीचा धोका', 'आगीत नुकसान', 'आगलागी']) {
    assert.equal(situationKind({ headlineMr }), 'fire')
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { situationKind } from '../server/wea.mjs'

test('situationKind does not read rain inside train, terrain or drain', () => {
  assert.equal(situationKind({ category: 'Met', event: 'Dense fog over ghat terrain' }), 'other')
  assert.equal(situationKind({ event: 'Storm drain cleaning in Pune' }), 'other')
  assert.equal(situationKind({ headlineEn: 'Train services delayed near Kasara' }), 'other')
})

test('situationKind still reads real rain wording', () => {
  assert.equal(situationKind({ event: 'Heavy rain warning' }), 'rain')
  assert.equal(situationKind({ headlineEn: 'Rainfall expected over Konkan' }), 'rain')
  assert.equal(situationKind({ event: 'Rains likely, rainy spell' }), 'rain')
  assert.equal(situationKind({ event: 'Raining heavily, rainstorm over Pune' }), 'rain')
  assert.equal(situationKind({ headlineEn: 'मुसळधार पाऊस' }), 'rain')
})

test('situationKind reads dam as a word, not inside a name', () => {
  assert.equal(situationKind({ headlineEn: 'Adam Nagar notice' }), 'other')
  assert.equal(situationKind({ headlineEn: 'Koyna dam release' }), 'flood')
})

test('situationKind does not read पूर inside पूर्व or संपूर्ण as a flood', () => {
  assert.equal(situationKind({ headlineEn: 'संपूर्ण पूर्व विदर्भात सूचना' }), 'other')
  assert.equal(situationKind({ headlineEn: 'नदीला पूर आला आहे' }), 'flood')
})

for (const word of ['Rainbow', 'Raincheck']) {
  test(`situationKind does not classify ${word} as rain`, () => {
    assert.equal(situationKind({ event: `${word} festival postponed` }), 'other')
  })
}

for (const word of [
  'rain', 'rains', 'rained', 'rainfall', 'rainfalls',
  'rainy', 'raining', 'rainstorm', 'rainstorms',
]) {
  test(`situationKind still classifies the ordinary rain form ${word}`, () => {
    assert.equal(situationKind({ event: `${word} near Pune` }), 'rain')
  })
}

test('inundation terms begin at a word boundary', () => {
  assert.equal(situationKind({ event: 'Survey of noninundated areas' }), 'other')
  for (const event of ['Inundation alert', 'Low-lying areas inundated', 'Canal inundating fields']) {
    assert.equal(situationKind({ event }), 'flood')
  }
})

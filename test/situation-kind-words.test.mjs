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
  assert.equal(situationKind({ headlineEn: 'मुसळधार पाऊस' }), 'rain')
})

test('situationKind reads dam as a word, not inside a name', () => {
  assert.equal(situationKind({ headlineEn: 'Adam Nagar notice' }), 'other')
  assert.equal(situationKind({ headlineEn: 'Koyna dam release' }), 'flood')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { clipAlertText } from '../web/ui-model.js'
import { metroExplainHref } from '../web/modules/metro-model.mjs'

const longAlert = {
  id: 'long-1',
  source: 'sachet',
  districts: [{ id: 'pune', en: 'Pune' }],
  contentByLanguage: {
    en: {
      headline: 'Heavy rain',
      description: 'Rain continues. '.repeat(500),
      instruction: 'Move to higher ground and call 112.',
    },
  },
}

test('explain link keeps the safety instruction and Metro caveat when the description is long', () => {
  const href = metroExplainHref(longAlert)
  const text = new URLSearchParams(href.split('#')[1]).get('alert')
  assert.ok(text.length <= 6000)
  assert.match(text, /Move to higher ground and call 112\./)
  assert.match(text, /Pune district alias only/)
})

test('clipAlertText shortens the longest section, not the trailing ones', () => {
  const out = clipAlertText(['headline', 'x'.repeat(5000), 'instruction', 'districts: Pune'], 100)
  assert.ok(out.length <= 100)
  assert.match(out, /^headline\n/)
  assert.match(out, /\ninstruction\ndistricts: Pune$/)
  assert.equal(clipAlertText(['a', 'b'], 100), 'a\nb')
})

test('tiny budgets are respected even when no section can shrink further', () => {
  assert.equal(clipAlertText(['A', 'B'], 0), '')
  assert.equal(clipAlertText(['A', 'B'], 1), '…')
  assert.ok(clipAlertText(['long', 'long', 'long'], 3).length <= 3)
})

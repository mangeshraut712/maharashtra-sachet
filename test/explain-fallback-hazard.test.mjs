import test from 'node:test'
import assert from 'node:assert/strict'
import { fallbackExplanation } from '../server/explain.mjs'

test('offline explainer does not read Marathi "संपूर्ण"/"पूर्व" as a flood (पूर)', () => {
  const heat = fallbackExplanation('संपूर्ण पूर्व विदर्भात उष्णतेची लाट')
  assert.equal(heat.hazardType, 'Heatwave')
  const other = fallbackExplanation('संपूर्ण राज्यात प्रशासकीय सूचना')
  assert.equal(other.hazardType, 'Public alert')
})

test('offline explainer still detects a genuine Marathi flood word', () => {
  assert.equal(fallbackExplanation('नदीला पूर आला आहे').hazardType, 'Heavy rain / flood')
})

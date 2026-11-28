import { test } from 'node:test'
import assert from 'node:assert/strict'
import { invoiceNumber, nextFriday, paise } from '../src/data.ts'

test('money conversion uses exact paise and rejects extra precision', () => {
  assert.equal(paise('350.25'), 35025)
  assert.equal(paise('0.07'), 7)
  assert.equal(paise('20.'), 2000)
  for (const bad of ['-10', '3.123', '1e3', 'NaN']) assert.equal(paise(bad), 0)
})

test('next Friday is strictly after the given local date', () => {
  assert.equal(nextFriday('2026-11-26'), '2026-11-27')
  assert.equal(nextFriday('2026-11-27'), '2026-12-04')
  assert.equal(invoiceNumber(5), 'KS-0005')
})

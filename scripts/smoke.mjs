import assert from 'node:assert/strict'

const base = process.env.APP_URL || 'http://localhost:3000'
async function get(path, body, asText = false) {
  const response = await fetch(base + path, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const text = await response.text()
  assert.ok(response.ok, path + ' ' + response.status + ': ' + text)
  return asText ? text : JSON.parse(text)
}

const html = await get('/', undefined, true)
assert.match(html, /<title>KaamSaathi/)
assert.equal(await get('/app', undefined, true), html)
assert.equal((await get('/manifest.webmanifest')).start_url, '/app')
const logo = await fetch(base + '/brand-mark.png')
assert.ok(logo.ok)
assert.match(logo.headers.get('content-type') ?? '', /image\/png/)
const script = html.match(/src="([^"]+\.js)"/)?.[1]
assert.ok(script)
assert.ok((await get(script, undefined, true)).length > 1000)
const health = await get('/api/health')
assert.equal(health.status, 'ok')
assert.equal(health.modelEnabled, false)
assert.equal((await get('/api/jobs')).length, 4)
const result = await get('/api/extract', {
  text: 'Aaj Shiv Mandir ke paas Sharma ji ke ghar fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.',
})
assert.equal(result.matches.length, 2)
assert.equal(result.matches[0].customer.landmark, 'Shiv Mandir')
assert.equal(result.recommended, result.matches[0].customer.id)
const invoice = await get('/api/jobs', { ...result.draft, customerId: result.recommended, requestId: 'compose-smoke-invoice' })
assert.equal(invoice.total, 53000)
assert.equal(invoice.paid, 30000)
await get('/api/jobs/' + invoice.id + '/reminders', { due: health.today })
const settled = await get('/api/jobs/' + invoice.id + '/payments', { amount: 23000, method: 'UPI', requestId: 'compose-smoke-payment' })
assert.equal(settled.paid, settled.total)
const reminders = await get('/api/reminders')
assert.equal(reminders.find(reminder => reminder.jobId === invoice.id)?.done, true)
console.log('Compose smoke passed: frontend, seed, keyless extraction, invoice, payment and reminder.')

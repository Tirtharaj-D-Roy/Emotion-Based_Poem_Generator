import test from 'node:test'
import assert from 'node:assert/strict'
import { GET, POST } from '../api/poem.js'

const brief = { text: 'the house is too quiet', from: 'joy', to: 'joy', lang: 'en', form: 'haiku' }
const good = { title: 'Quiet', stanzas: [['your number still saved', 'I type hello, then I let', 'the screen go to sleep'], ['rain on the window', 'even the glass has given', 'up holding it in']] }
const parts = { title: 'Quiet', part1: [good.stanzas[0].join(' / ')], part2: [good.stanzas[1].join(' / ')] }
let visitor = 0
const post = (body, headers = {}) => POST(new Request('https://poems.test/api/poem', {
  method: 'POST', body: JSON.stringify(body), headers: { host: 'poems.test', origin: 'https://poems.test', 'x-real-ip': String(visitor++), ...headers },
}))
const groq = (t, answer) => t.mock.method(globalThis, 'fetch', async (url, req) => {
  const out = answer(JSON.parse(req.body), req)
  return typeof out === 'number' ? new Response('', { status: out }) : Response.json({ choices: [{ message: { content: JSON.stringify(out) } }] })
})

test('without a key the site says so and nothing breaks', async () => {
  delete process.env.GROQ_API_KEY
  assert.deepEqual(await (await GET()).json(), { ready: false })
  assert.equal((await post(brief)).status, 503)
})

test('a poem is streamed and the key never reaches the visitor', async t => {
  process.env.GROQ_API_KEY = 'secret-key'
  groq(t, (_, req) => { assert.equal(req.headers.Authorization, 'Bearer secret-key'); return parts })
  const text = await (await post(brief)).text()
  assert.ok(!text.includes('secret-key'))
  const events = text.trim().split('\n').map(l => JSON.parse(l))
  assert.deepEqual(events.map(e => Object.keys(e)[0]), ['draft', 'poem'])
  assert.deepEqual(events[1].poem.stanzas, good.stanzas)
})

test('when one model is at its limit the other takes over', async t => {
  const tried = []
  groq(t, b => { tried.push(b.model); return b.model.includes('120b') ? 429 : parts })
  assert.match(await (await post(brief)).text(), /"poem":\{"title":"Quiet"/)
  assert.deepEqual(tried, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'])
})

test('a rejected key is hidden behind a plain message', async t => {
  groq(t, () => 401)
  t.mock.method(console, 'error', () => {})
  assert.match(await (await post(brief)).text(), /not available right now/)
})

test('one line can be rewritten, and lines that break the metre are dropped', async t => {
  groq(t, () => ({ lines: ['far too many syllables in this one', 'your name in my phone', 'your number still saved'] }))
  assert.deepEqual(await (await post({ ...brief, stanzas: good.stanzas, line: 0 })).json(), { lines: ['your name in my phone'] })
})

test('misuse is refused before Groq is called', async t => {
  const f = groq(t, () => parts)
  assert.equal((await post(brief, { origin: 'https://elsewhere.test' })).status, 403)
  assert.equal((await post({ ...brief, form: 'constructor' })).status, 400)
  assert.equal((await post({ ...brief, text: 'x'.repeat(601) })).status, 400)
  assert.equal((await (await post({ ...brief, text: 'I want to die' })).json()).care, true)
  assert.equal((await post({ ...brief, stanzas: [[1]], line: 0 })).status, 400)
  assert.equal(f.mock.callCount(), 0)
  let last
  for (let i = 0; i < 7; i++) last = await post(brief, { 'x-real-ip': 'same' })
  assert.equal(last.status, 429)
})

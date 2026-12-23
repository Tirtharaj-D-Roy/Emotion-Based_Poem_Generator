import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check, loadRhymes } from '../js/verse.js'
import { EMOTIONS, compose, readPoem, writeWithAI } from '../js/writer.js'

loadRhymes(readFileSync(new URL('../data/rhymes.txt', import.meta.url), 'utf8'))

test('the built-in poet writes a clean poem for every choice', () => {
  for (const lang of ['en', 'hi', 'es']) for (const form of ['couplets', 'haiku']) for (const from of Object.keys(EMOTIONS)) for (const to of Object.keys(EMOTIONS)) {
    const poem = compose({ from, to, lang, form })
    const lines = poem.stanzas.flat()
    assert.deepEqual(check(lines, form, lang).problems, [])
    assert.equal(new Set(lines).size, lines.length, 'no repeated lines')
    assert.equal(lines.length, form === 'haiku' ? 6 : from === to ? 8 : 10)
  }
})

test('model replies are read even when wrapped in extra text', () => {
  assert.deepEqual(readPoem('<think>{no}</think>Sure!\n```json\n{"title":"T","stanzas":[["a","b"],"c\\nd"]}\n```'), { title: 'T', stanzas: [['a', 'b'], ['c', 'd']] })
  assert.deepEqual(readPoem('{"title":"T","stanzas":[{"line1":"a","line2":"b"},{"lines":["c"]}]}').stanzas, [['a', 'b'], ['c']])
  assert.equal(readPoem('I cannot do that'), null)
  assert.equal(readPoem('{"title":"T"}'), null)
})

test('a faulty draft is sent back with its faults, and the best one is kept', async t => {
  const good = { title: 'Lock', stanzas: [['three in the morning', 'all the coats turn into men', 'I count my own breath'], ['the lift stops, lights blink', 'my heart climbs the stairs instead', 'two floors at a time']] }
  const bad = { title: 'Lock', stanzas: [['three', ...good.stanzas[0].slice(1)], good.stanzas[1]] }
  const replies = [JSON.stringify(bad), JSON.stringify(good)]
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, req) => {
    sent.push(JSON.parse(req.body))
    return Response.json({ choices: [{ message: { content: replies.shift() } }] })
  })
  const drafts = []
  const brief = { text: 'I cannot sleep', from: 'fear', to: 'fear', lang: 'en', form: 'haiku' }
  const poem = await writeWithAI({ provider: 'groq', key: 'k', model: '' }, brief, d => drafts.push(d.problems.length))
  assert.deepEqual(drafts, [1, 0])
  assert.deepEqual(poem.stanzas, good.stanzas)
  assert.match(sent[1].messages.at(-1).content, /Line 1 \("three"\) has 1 syllables and needs 5/)
})

test('errors say what to do', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 401 }))
  await assert.rejects(writeWithAI({ provider: 'groq', key: 'bad' }, { text: 'x', from: 'joy', to: 'joy', lang: 'en', form: 'haiku' }, () => {}), /key was not accepted/)
})

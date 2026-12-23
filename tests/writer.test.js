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

const haiku = [['four in the kitchen', 'every shirt becomes a man', 'the tap keeps its count'], ['the bus shuts its doors', 'my knees climb the stairs instead', 'one floor at a time']]
const brief = { text: 'I cannot sleep', from: 'fear', to: 'fear', lang: 'en', form: 'haiku' }

test('the best version of each part is kept, and only the weak part is asked for again', async t => {
  const replies = [
    { title: 'Lock', part1: ['three / every shirt becomes a man / no', haiku[0].join(' / ')], part2: [['far too many syllables here', 'my knees climb the stairs instead', 'one floor at a time']] },
    { title: 'Other', part2: [haiku[1].join('/')] },
  ]
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, req) => {
    sent.push(JSON.parse(req.body).messages.at(-1).content)
    return Response.json({ choices: [{ message: { content: JSON.stringify(replies.shift()) } }] })
  })
  const drafts = []
  const poem = await writeWithAI({ provider: 'groq', key: 'k', model: '' }, brief, d => drafts.push(d.problems.length))
  assert.deepEqual(drafts, [1, 0])
  assert.deepEqual(poem, { title: 'Lock', stanzas: haiku, problems: [] })
  assert.match(sent[1], /Part 1 \(finished\)/)
  assert.match(sent[1], /has 8 syllables and needs 5/)
  assert.ok(!sent[1].includes('versions of part 1'))
})

test('an editing pass picks the versions that belong together', async t => {
  const other = ['a spoon on the floor', 'nobody comes to lift it', 'the fridge hums along']
  const replies = [{ title: 'T', part1: [other.join(' / '), haiku[0].join(' / ')], part2: [haiku[1].join(' / ')] }, { pick: [2, 1] }]
  t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [{ message: { content: JSON.stringify(replies.shift()) } }] }))
  assert.deepEqual((await writeWithAI({ provider: 'groq', key: 'k' }, brief, () => {})).stanzas, haiku)
})

test('example lines are never passed off as new ones', async t => {
  const copied = ['three in the morning', 'all the coats turn into men', 'I count my own breath']
  t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [{ message: { content: JSON.stringify({ title: 'x', part1: [copied.join(' / ')], part2: [haiku[1].join(' / ')] }) } }] }))
  await assert.rejects(writeWithAI({ provider: 'groq', key: 'k' }, brief, () => {}), /did not return a poem/)
})

test('a sonnet is built from three quatrains and a couplet', async t => {
  const q = ['a b day', 'c d night', 'e f way', 'g h light']
  t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [{ message: { content: JSON.stringify({ title: 'S', part1: [q], part2: [q], part3: [q.join(' / ')], part4: ['i day / j way'] }) } }] }))
  const poem = await writeWithAI({ provider: 'groq', key: 'k' }, { ...brief, form: 'sonnet' }, () => {}, 1)
  assert.deepEqual(poem.stanzas.map(s => s.length), [4, 4, 4, 2])
  assert.ok(poem.problems.every(p => !p.includes('rhyme')))
})

test('errors say what to do', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 401 }))
  await assert.rejects(writeWithAI({ provider: 'groq', key: 'bad' }, brief, () => {}), /key was not accepted/)
})

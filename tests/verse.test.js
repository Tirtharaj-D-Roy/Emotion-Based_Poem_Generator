import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check, count, loadRhymes, rhymes } from '../js/verse.js'
import { COUPLETS, HAIKU, parse } from '../js/bank.js'

loadRhymes(readFileSync(new URL('../data/rhymes.txt', import.meta.url), 'utf8'))

for (const [form, bank] of Object.entries({ couplets: COUPLETS, haiku: HAIKU })) {
  for (const lang of Object.keys(bank)) {
    test(`every ${lang} ${form} entry keeps its metre and rhyme`, () => {
      const wrong = Object.values(bank[lang]).flatMap(b => parse(b)).flatMap(lines => check(lines, form, lang).problems)
      assert.deepEqual(wrong, [])
    })
  }
}

test('famous lines are counted the way textbooks count them', () => {
  assert.equal(count("Shall I compare thee to a summer's day", 'en'), 10)
  assert.equal(count('Volverán las oscuras golondrinas', 'es'), 11)
  assert.equal(count('En tu balcón sus nidos a colgar', 'es'), 11)
  assert.equal(count('मंगल भवन अमंगल हारी', 'hi'), 16)
  assert.equal(count('बड़ा हुआ तो क्या हुआ जैसे पेड़ खजूर', 'hi'), 24)
})

test('rhymes are heard, not spelled', () => {
  assert.ok(rhymes('a heavy sky', 'four floors high', 'en'))
  assert.ok(!rhymes('I love', 'I move', 'en'))
  assert.ok(!rhymes('the same word', 'one word', 'en'))
  assert.ok(rhymes('todo cruje', 'tose y ruge', 'es'))
  assert.ok(!rhymes('mi casa', 'mi mesa', 'es'))
  assert.ok(rhymes('पास कहाँ है', 'एक यहाँ है', 'hi'))
  assert.ok(!rhymes('मेरा घर', 'मेरी बात', 'hi'))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Reader, inCrisis } from '../js/emotion.js'

const file = p => readFileSync(new URL(p, import.meta.url))
const reader = new Reader(JSON.parse(file('../model/meta.json')), new Uint8Array(file('../model/weights.bin')).buffer)

test('the browser gives the same answers as the training script', () => {
  for (const { text, p } of JSON.parse(file('./probe.json'))) {
    reader.probabilities(text).forEach((v, i) => assert.ok(Math.abs(v - p[i]) < 0.002, `${text}: ${v} vs ${p[i]}`))
  }
})

test('plain feelings are read correctly', () => {
  const cases = {
    'I miss my grandmother so much': 'sadness', 'thank you for staying up with me': 'gratitude', 'I love you more every day': 'love',
    'I am so angry at him for lying': 'anger', 'I am scared of the dark': 'fear', 'मुझे बहुत डर लग रहा है': 'fear', 'Estoy muy triste hoy': 'sadness',
    'I am not happy': 'sadness', 'मैं खुश नहीं हूँ': 'sadness', 'I am not scared anymore': 'hope',
  }
  for (const [text, want] of Object.entries(cases)) assert.equal(reader.read(text).best.name, want, text)
})

test('crisis messages are caught and ordinary sadness is not', () => {
  for (const t of ['I want to die', 'I don’t want to live anymore', 'मैं जीना नहीं चाहता', 'quiero morir']) assert.ok(inCrisis(t), t)
  for (const t of ['I am dying to see you', 'I miss her', 'मैं उदास हूँ', 'my phone died']) assert.ok(!inCrisis(t), t)
})

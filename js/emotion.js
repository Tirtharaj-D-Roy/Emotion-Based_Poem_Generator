// Reads emotion from text on the device. The features must match training/train.py exactly.

const WORD = /[a-z\u00df-\u00f6\u00f8-\u024f\u0900-\u0963\u0966-\u097f']+|[\u2600-\u27bf\u{1f300}-\u{1faff}]/gu
const utf8 = new TextEncoder()

function bucket(s, size) {
  let h = 2166136261
  for (const b of utf8.encode(s)) h = Math.imul(h ^ b, 16777619) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) % size
}

const split = text => text.toLowerCase().normalize('NFC').replace(/’/g, "'").match(WORD) || []

const NEGATORS = new Set(['not', 'no', 'never', 'without', 'cannot', 'cant', 'dont', 'isnt', 'nunca', 'jamás', 'sin'])
const HINDI_NEGATORS = new Set(['नहीं', 'न', 'मत', 'नही'].map(w => w.normalize('NFC')))

// English and Spanish negate what follows. Hindi usually negates what came just before.
function negated(words) {
  const out = new Set()
  words.forEach((w, i) => {
    if (NEGATORS.has(w) || w.endsWith("n't")) [1, 2, 3].forEach(k => out.add(i + k))
    else if (HINDI_NEGATORS.has(w)) [1, 2].forEach(k => out.add(i - k))
  })
  return out
}

function features(words, size) {
  const out = new Set()
  const flipped = negated(words)
  words.forEach((w, i) => {
    if (flipped.has(i)) out.add(bucket('n' + w, size))
    out.add(bucket('w' + w, size))
    if (i) out.add(bucket('b' + words[i - 1] + ' ' + w, size))
    const padded = [...`<${w}>`]
    for (const n of [3, 4, 5]) {
      for (let j = 0; j + n <= padded.length; j++) out.add(bucket('c' + padded.slice(j, j + n).join(''), size))
    }
  })
  return out
}

export class Reader {
  constructor(meta, weights) {
    this.meta = meta
    this.w = new Int8Array(weights)
  }

  scores(words) {
    const { emotions, buckets, step, bias } = this.meta
    const f = features(words, buckets)
    const k = step / Math.sqrt(Math.max(1, f.size))
    return emotions.map((_, e) => {
      let z = 0
      for (const i of f) z += this.w[i * emotions.length + e]
      return bias[e] + z * k
    })
  }

  probabilities(text) {
    return this.scores(split(text)).map(z => 1 / (1 + Math.exp(-z)))
  }

  // Returns emotions strongest first, whether the model is sure, and the words that tipped it.
  read(text) {
    const words = split(text)
    const { emotions, cuts } = this.meta
    const p = this.probabilities(text)
    const ranked = emotions.map((name, i) => ({ name, i, p: p[i], over: p[i] / cuts[i] })).sort((a, b) => b.over - a.over)
    const top = ranked[0]
    const full = this.scores(words)[top.i]
    const clues = words.length < 2 ? [] : [...new Set(words)]
      .map(w => ({ w, drop: full - this.scores(words.filter(x => x !== w))[top.i] }))
      .filter(c => c.drop > 0.4 && c.w.length > 2).sort((a, b) => b.drop - a.drop).slice(0, 3).map(c => c.w)
    return { found: ranked.filter(r => r.over >= 1), best: top, clues }
  }
}

// Messages about ending one's life get help, not a poem.
const CRISIS = [
  /\b(kill(ing)? (myself|me)|end(ing)? (my life|it all)|suicid\w*|(want|wanna|going|ready) (to )?die|better off dead|hurt(ing)? myself|harm(ing)? myself|self[- ]?harm|don'?t want to (live|be alive|exist)|no reason to live)\b/i,
  /(आत्महत्या|ख़ुदकुशी|खुदकुशी|मर जाना चाह|मरना चाह|जीना नहीं चाह|जान दे)/,
  /\b(khudkushi|aatmahatya|mar ?jana chah\w*|marna chah\w*|jeena nahi chah\w*|jina nahi chah\w*)\b/i,
  /(suicid|quiero morir|matarme|quitarme la vida|no quiero vivir|hacerme daño|acabar con mi vida)/i,
]
export const inCrisis = text => CRISIS.some(r => r.test(text.normalize('NFC').replace(/’/g, "'")))

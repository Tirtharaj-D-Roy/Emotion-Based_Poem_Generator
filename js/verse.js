// Counts metre and hears rhymes in English, Hindi and Spanish.
// English uses the CMU Pronouncing Dictionary. Hindi and Spanish are regular enough for rules.

export const FORMS = {
  couplets: { name: 'Couplets', metre: { en: 8, es: 8, hi: 16 }, slack: 1 },
  haiku: { name: 'Haiku', pattern: [5, 7, 5], slack: 0 },
  sonnet: { name: 'Sonnet', metre: { en: 10, es: 11, hi: 24 }, slack: 1, length: 14, scheme: 'ABABCDCDEFEFGG' },
  free: { name: 'Free verse' },
}

const english = new Map()

export function loadRhymes(text) {
  for (const line of text.split('\n')) {
    const [key, ...words] = line.split(' ')
    for (const entry of words) {
      const word = entry.slice(0, -1)
      if (!english.has(word)) english.set(word, [])
      english.get(word).push([key, +entry.slice(-1)])
    }
  }
}

const words = s => s.normalize('NFC').toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{M}]+(?:'[\p{L}]+)*/gu) || []
const last = a => a[a.length - 1]

// ---------------------------------------------------------------- English
function guess(word) {
  const w = word.replace(/(?:[^laeiouy]es|[^aeioutd]ed|[^aeioul]e)$/, m => m[0])
  return [word.slice(-3), Math.max(1, (w.match(/[aeiouy]+/g) || []).length)]
}
const sounds = w => english.get(w) || english.get(w.replace(/'s$/, '')) || [guess(w)]

// ---------------------------------------------------------------- Spanish
const bare = s => s.normalize('NFD').replace(/[\u0300\u0301]/g, '').normalize('NFC')

function nuclei(word) {
  const w = word.replace(/qu(?=[eiéí])/g, 'k').replace(/gu(?=[eiéí])/g, 'g').replace(/h/g, '').replace(/y$/, 'i').replace(/^y$/, 'i')
  const out = []
  for (const run of w.matchAll(/[aeiouáéíóúü]+/g)) {
    let open = false
    ;[...run[0]].forEach((c, i) => {
      const strong = /[aeoáéóíú]/.test(c)
      if (i === 0 || (strong && open)) out.push({ at: run.index + i, end: 0, mark: false })
      if (i === 0) open = strong
      else if (strong) open = true
      const n = last(out)
      if (strong || !open) n.at = run.index + i // in "ui" and "iu" the second vowel carries the stress
      if (/[áéíóú]/.test(c)) n.mark = true
    })
  }
  return { w, out }
}

function stress({ w, out }) {
  const marked = out.findIndex(n => n.mark)
  if (marked >= 0) return marked
  return Math.max(0, out.length - (/[aeiouns]$/.test(w) ? 2 : 1))
}

function spanishLine(ws) {
  let [count, joins] = [0, 0]
  ws.forEach((word, i) => {
    count += nuclei(word).out.length
    if (i && /[aeiouáéíóúy]$/.test(ws[i - 1]) && /^(h?[aeiouáéíóú]|y$)/.test(word) && !/^h?(ie|ue)/.test(word)) joins++
  })
  const end = nuclei(last(ws))
  count += 1 - (end.out.length - 1 - stress(end)) - joins
  return joins ? [count, count + 1] : [count] // poets may leave one join open (hiato)
}

function spanishRhyme(word) {
  const n = nuclei(word)
  return bare(n.w.slice(n.out[stress(n)].at)).replace(/v/g, 'b').replace(/g(?=[ei])/g, 'j').replace(/ll/g, 'y').replace(/z|c(?=[ei])/g, 's')
}

// ---------------------------------------------------------------- Hindi
// Splits a word into aksharas, each worth one beat (laghu) or two (guru).
function aksharas(word) {
  const out = []
  let joined = false
  for (const c of word.normalize('NFD')) {
    if (c === '़') continue
    if (/[क-ह]/.test(c)) {
      if (joined) { last(out).c += c; joined = false } else out.push({ c, v: '', beats: 1 })
    } else if (c === '्') {
      joined = true
      if (out.length > 1) out[out.length - 2].beats = 2
    } else if (/[ािीुूृेैोौॉ]/.test(c)) {
      last(out).v = c
      if (!/[िुृ]/.test(c)) last(out).beats = 2
    } else if (/[अ-औ]/.test(c)) {
      out.push({ c: '', v: c, beats: /[अइउऋ]/.test(c) ? 1 : 2 })
    } else if (c === 'ं' && out.length) last(out).beats = 2
  }
  return out
}
const SIGN = { 'ा': 'आ', 'ि': 'इ', 'ी': 'ई', 'ु': 'उ', 'ू': 'ऊ', 'े': 'ए', 'ै': 'ऐ', 'ो': 'ओ', 'ौ': 'औ' }
const vowel = a => SIGN[a.v] || a.v

function hindiRhyme(a, b) {
  a = [...a]
  b = [...b]
  while (a.length > 1 && b.length > 1 && last(a) === last(b)) { a.pop(); b.pop() } // the refrain (radif)
  if (last(a) === last(b)) return false
  const [x, y] = [aksharas(last(a)), aksharas(last(b))]
  const [p, q] = [last(x), last(y)]
  if (!p || !q || vowel(p) !== vowel(q)) return false
  if (x.length === 1 || y.length === 1) return x.length === y.length || p.c === q.c || !!p.v
  return last([...p.c]) === last([...q.c]) && (p.v !== '' && p.c !== '' || vowel(x[x.length - 2]) === vowel(y[y.length - 2]))
}

// ---------------------------------------------------------------- public
export function count(line, lang, form) {
  const ws = words(line)
  if (!ws.length) return 0
  if (lang === 'es') return spanishLine(ws)[0]
  if (lang === 'hi') {
    const all = ws.flatMap(aksharas)
    return form === 'haiku' ? all.length : all.reduce((n, a) => n + a.beats, 0)
  }
  return ws.reduce((n, w) => n + sounds(w)[0][1], 0)
}

function options(line, lang) { // every accepted way to count a line
  if (lang === 'es') return spanishLine(words(line))
  let set = new Set([0])
  for (const w of words(line)) set = new Set([...set].flatMap(n => sounds(w).map(s => n + s[1])))
  return [...set]
}

export function rhymes(one, two, lang) {
  const [a, b] = [words(one), words(two)]
  if (!a.length || !b.length) return false
  if (lang === 'hi') return hindiRhyme(a, b)
  const [x, y] = [last(a), last(b)]
  if (x === y) return false
  if (lang === 'es') return spanishRhyme(x) === spanishRhyme(y)
  return sounds(x).some(([k]) => sounds(y).some(([j]) => k === j))
}

export const measured = lang => ['en', 'hi', 'es'].includes(lang)

// Checks a poem against its form. Returns one entry per line and a list of plain-language problems.
// Pass a rhyme scheme to check one part of a longer poem on its own.
export function check(lines, form, lang, part) {
  const f = FORMS[form]
  const out = lines.map(text => ({ text, count: measured(lang) ? count(text, lang, form) : null, target: null, ok: true, rhyme: null }))
  const problems = []
  if (f.length && !part && lines.length !== f.length) problems.push(`The poem has ${lines.length} lines and needs exactly ${f.length}.`)
  if (form === 'haiku' && lines.length % 3) problems.push('The number of lines must be a multiple of 3.')
  if (form === 'couplets' && lines.length % 2) problems.push('The number of lines must be even.')
  if (!measured(lang)) return { lines: out, problems }
  const unit = lang === 'hi' ? (form === 'haiku' ? 'aksharas' : 'matras') : 'syllables'
  out.forEach((l, i) => {
    l.target = f.pattern ? f.pattern[i % 3] : f.metre ? f.metre[lang] : null
    if (l.target === null) return
    const ways = lang === 'hi' || !l.count ? [l.count] : options(l.text, lang)
    l.count = ways.reduce((a, b) => Math.abs(b - l.target) < Math.abs(a - l.target) ? b : a)
    l.ok = Math.abs(l.count - l.target) <= f.slack
    if (!l.ok) problems.push(`Line ${i + 1} ("${l.text}") has ${l.count} ${unit} and needs ${l.target}.`)
  })
  const scheme = part || f.scheme || (form === 'couplets' ? lines.map((_, i) => i >> 1).map(String) : null)
  if (scheme) {
    out.forEach((l, i) => {
      const j = [...scheme].findIndex((s, k) => k < i && s === scheme[i])
      if (j < 0) return
      l.rhyme = out[j].rhyme = rhymes(out[j].text, l.text, lang)
      if (!l.rhyme) problems.push(`Lines ${j + 1} and ${i + 1} must rhyme ("${last(words(out[j].text)) || ''}" / "${last(words(l.text)) || ''}").`)
    })
  }
  return { lines: out, problems }
}

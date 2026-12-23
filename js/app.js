import { Reader, inCrisis } from './emotion.js'
import { COLOURS, Ink } from './ink.js'
import { FeelingMap } from './map.js'
import { Sound } from './sound.js'
import { check, loadRhymes, measured } from './verse.js'
import { BUILT_IN, EMOTIONS, FORMS, LANGUAGES, PROVIDERS, ask, compose, rewriteLine, writeWithAI } from './writer.js'

const $ = id => document.getElementById(id)
const make = (tag, props = {}, ...children) => {
  const n = Object.assign(document.createElement(tag), props)
  n.append(...children)
  return n
}
const wait = ms => new Promise(done => setTimeout(done, ms))
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } },
}
const STARTERS = [
  'I miss home and the house is too quiet',
  "Exam tomorrow and my hands won't stay still",
  'आज माँ की बहुत याद आ रही है',
  "We won, and I can't stop smiling",
]
const SPEECH = { en: 'en-IN', hi: 'hi-IN', es: 'es-ES', as: 'as-IN', bn: 'bn-IN', fr: 'fr-FR', de: 'de-DE', mr: 'mr-IN', pa: 'pa-IN', ta: 'ta-IN', ur: 'ur-PK' }

const ink = new Ink($('ink'), still)
const map = new FeelingMap($('map'), (from, to) => { $('from').value = from; $('to').value = from === to ? 'stay' : to; follow() })
const sound = new Sound()
$('map').append($('map').querySelector('.note'))

let reader = null
let poem = null // { title, stanzas, text, from, to, lang, form }
let siteReady = false
let languageChosen = false // once they pick a language, stop guessing it
let ai = store.get('ai', null)
if (!PROVIDERS[ai?.provider]) ai = null
const poet = () => ai?.provider || (siteReady ? 'site' : 'device')

const ready = Promise.all([
  fetch('model/meta.json').then(r => r.json()),
  fetch('model/weights.bin').then(r => r.arrayBuffer()),
]).then(([meta, weights]) => { reader = new Reader(meta, weights); read() })
const rhymesReady = fetch('data/rhymes.txt').then(r => r.text()).then(loadRhymes)
ready.catch(() => { $('reading').textContent = 'The emotion reader did not load. Pick a starting emotion yourself, or reload the page.' })
rhymesReady.catch(() => {})
fetch('/api/poem').then(r => r.ok ? r.json() : {}).then(r => { siteReady = !!r.ready }).catch(() => {}).finally(() => fillMenus())

// ---------------------------------------------------------------- reading the feeling
const option = (value, label, disabled = false) => make('option', { value, textContent: label, disabled })

function fillMenus() {
  const online = poet() !== 'device'
  const keep = { lang: $('lang').value || 'en', shape: $('shape').value || 'couplets' }
  const menu = (names, allowed) => Object.entries(names).map(([k, n]) => {
    const locked = !online && !allowed.includes(k)
    return option(k, locked ? `${n} (needs an AI poet)` : n, locked)
  })
  $('lang').replaceChildren(...menu(LANGUAGES, BUILT_IN.languages))
  $('shape').replaceChildren(...menu(Object.fromEntries(Object.entries(FORMS).map(([k, f]) => [k, f.name.toLowerCase()])), BUILT_IN.forms))
  $('lang').value = online || BUILT_IN.languages.includes(keep.lang) ? keep.lang : 'en'
  $('shape').value = online || BUILT_IN.forms.includes(keep.shape) ? keep.shape : 'couplets'
  document.body.classList.toggle('plain', !online)
  $('hint').textContent = online ? 'Click a line to change it yourself, or press "Other lines" for ideas.' : 'Click a line to change it. The metre is counted again as you type.'
}

const destination = () => $('to').value === 'stay' ? $('from').value : $('to').value

function follow() { // the page, the map and the sound all follow the two menus
  const [from, to] = [$('from').value, destination()]
  map.set(from, to)
  ink.pour(from, to)
  sound.play(from)
}

function read() {
  const text = $('feeling').value.trim()
  $('starters').hidden = !!text
  $('care').hidden = !inCrisis(text)
  if (!text || !reader || !$('care').hidden) {
    $('reading').textContent = ''
    map.strengths(null)
    if (poem && !text) return // an open poem keeps its colours
    map.set($('from').value, destination())
    return ink.pour()
  }
  if (!languageChosen) $('lang').value = /[\u0900-\u097f]/.test(text) ? 'hi' : /[ñ¿¡áéíóú]|\b(estoy|tengo|siento|quiero|muy|hoy)\b/i.test(text) ? 'es' : 'en'
  const { found, best, clues } = reader.read(text)
  const names = found.slice(0, 2).map(f => f.name)
  const p = reader.probabilities(text)
  map.strengths(Object.fromEntries(reader.meta.emotions.map((e, i) => [e, p[i]])))
  $('from').value = best.name
  $('reading').textContent = names.length
    ? `This reads as ${names.join(', with some ')}.${clues.length ? ` What gave it away: ${clues.join(', ')}.` : ''}`
    : `Hard to tell from this. ${best.name[0].toUpperCase() + best.name.slice(1)} is the closest guess, and you can change it.`
  map.set(best.name, destination())
  ink.pour(best.name, $('to').value === 'stay' ? names[1] || best.name : $('to').value)
  sound.play(best.name)
}

// ---------------------------------------------------------------- writing
async function* events(response) { // one JSON object a line, as they arrive
  const lines = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  for (;;) {
    const { value, done } = await lines.read()
    rest += value || ''
    const parts = rest.split('\n')
    rest = parts.pop()
    for (const p of parts) if (p) yield JSON.parse(p)
    if (done) return
  }
}

async function site(body) {
  const res = await fetch('/api/poem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('Could not reach the AI poet. Check your connection.') })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'The AI poet is not available right now.')
  return res
}

async function writeOnSite(brief, onDraft) {
  for await (const e of events(await site(brief))) {
    if (e.draft) onDraft(e.draft)
    if (e.poem) return e.poem
    if (e.error) throw new Error(e.error)
  }
  throw new Error('The AI poet stopped halfway.')
}

let writing = false
async function write() {
  if (writing) return
  const text = $('feeling').value.trim()
  if (inCrisis(text)) return $('care').scrollIntoView({ behavior: 'smooth' })
  const brief = { text, from: $('from').value, to: destination(), lang: $('lang').value, form: $('shape').value }
  const who = poet()
  if (!text) {
    $('status').textContent = 'Write a few words about how you feel first.'
    return $('feeling').focus()
  }
  writing = true
  stopReciting()
  $('status').textContent = ''
  $('write').disabled = $('again').disabled = true
  try {
    if (who === 'device') {
      show({ ...brief, ...compose(brief) })
      return
    }
    waitFor(brief)
    await rhymesReady.catch(() => {})
    // each draft stays on the page long enough to see what was wrong with it
    let scene = Promise.resolve()
    const onDraft = ({ n, poem: draft, problems }) => { if (draft) scene = scene.then(() => showDraft({ ...brief, ...draft }, n, problems)) }
    try {
      const made = who === 'site' ? await writeOnSite(brief, onDraft) : await writeWithAI(ai, brief, onDraft)
      await scene
      $('lines').classList.remove('drafting')
      show({ ...brief, ...made }, { revise: true })
    } catch (e) {
      await scene
      if (!BUILT_IN.languages.includes(brief.lang) || !BUILT_IN.forms.includes(brief.form)) throw e
      show({ ...brief, ...compose(brief) })
      await rhymesReady.catch(() => {})
      tell(`${e.message} The built-in poet wrote this one.`)
    }
  } catch (e) {
    $('poem').hidden = true
    $('status').textContent = e.message
    $('form').scrollIntoView({ behavior: 'smooth' })
  } finally {
    $('lines').classList.remove('drafting')
    writing = false
    $('write').disabled = $('again').disabled = false
  }
}

const toPoem = () => $('poem').scrollIntoView({ behavior: still ? 'auto' : 'smooth' })

function waitFor(brief) {
  poem = null
  document.body.classList.remove('shared')
  $('title').textContent = 'Writing…'
  $('epigraph').textContent = `“${brief.text}”`
  $('epigraph').hidden = false
  $('lines').className = 'drafting'
  const count = { haiku: 6, sonnet: 14, free: 12 }[brief.form] || 8
  const box = make('div', { className: 'stanza waiting' })
  for (let i = 0; i < count; i++) {
    const bar = make('i')
    bar.style.width = `${brief.form === 'haiku' ? [26, 38, 24][i % 3] : 42 + (i * 37) % 17}%`
    bar.style.animationDelay = `${i * 0.12}s`
    box.append(bar)
  }
  $('lines').replaceChildren(box)
  tell('')
  $('poem').hidden = false
  toPoem()
}

async function showDraft(draft, n, problems) {
  show(draft, { revise: n > 1, scroll: false })
  $('lines').classList.add('drafting')
  const { lines } = check(draft.stanzas.flat(), draft.form, draft.lang)
  document.querySelectorAll('.line').forEach((row, i) => row.classList.toggle('wrong', !lines[i].ok || lines[i].rhyme === false))
  tell(problems.length ? `Draft ${n} breaks the ${FORMS[draft.form].name.toLowerCase()} rules in ${problems.length === 1 ? 'one place' : `${problems.length} places`}.${n < 3 ? ' Sending it back.' : ''}` : '')
  if (problems.length) await wait(still ? 500 : 2600)
}

// ---------------------------------------------------------------- showing the poem
const rows = () => [...document.querySelectorAll('.line')]

function lineRow(text, s, l, i) {
  const span = make('span', { textContent: text, spellcheck: false, contentEditable: 'true' })
  span.setAttribute('role', 'textbox')
  span.setAttribute('aria-label', `Line ${i + 1}`)
  span.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); span.blur() } })
  span.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text').replace(/\s+/g, ' ')) })
  span.addEventListener('input', () => { poem.stanzas[s][l] = span.textContent.replace(/\s+/g, ' '); measure() })
  const other = make('button', { type: 'button', className: 'quiet other', textContent: 'Other lines' })
  other.setAttribute('aria-label', `Other ideas for line ${i + 1}`)
  const row = make('div', { className: 'line' }, span, make('output'), other)
  other.onclick = () => suggest(row, s, l, i)
  return row
}

function show(next, { scroll = true, revise = false } = {}) {
  const same = revise && poem && poem.stanzas.map(s => s.length).join() === next.stanzas.map(s => s.length).join()
  const before = same ? poem.stanzas.flat() : []
  const old = rows()
  poem = { ...next, stanzas: next.stanzas.map(s => [...s]) }
  $('title').textContent = poem.title
  $('epigraph').textContent = poem.text ? `“${poem.text}”` : ''
  $('epigraph').hidden = !poem.text
  $('lines').lang = poem.lang
  $('lines').dir = 'auto'
  let i = -1
  let fresh = 0
  $('lines').replaceChildren(...poem.stanzas.map((stanza, s) => make('div', { className: 'stanza' }, ...stanza.map((text, l) => {
    i++
    if (same && before[i] === text) { old[i].classList.remove('wrong'); return old[i] } // lines that survived stay put
    const row = lineRow(text, s, l, i)
    row.style.animationDelay = `${fresh++ * 0.16}s`
    return row
  }))))
  $('poem').hidden = false
  $('from').value = poem.from
  $('to').value = poem.from === poem.to ? 'stay' : poem.to
  follow()
  rhymesReady.catch(() => {}).then(measure)
  if (scroll && !same) toPoem()
}

const tell = text => { $('verdict').textContent = text }

function measure() {
  if (!poem) return
  const { lines, problems } = check(poem.stanzas.flat(), poem.form, poem.lang)
  document.querySelectorAll('.line output').forEach((out, i) => {
    const l = lines[i]
    out.textContent = l.count === null ? '' : `${l.count}${l.target ? ` of ${l.target}` : ''}${l.rhyme === false ? ', no rhyme' : ''}`
    out.className = l.ok && l.rhyme !== false ? '' : 'off'
  })
  if ($('lines').classList.contains('drafting')) return
  const metred = FORMS[poem.form].metre || FORMS[poem.form].pattern
  tell(!metred ? '' : !measured(poem.lang)
    ? `The metre checker doesn't know ${LANGUAGES[poem.lang]} yet, so this one is unchecked.`
    : problems.length ? `${problems[0]}${problems.length > 1 ? ` (${problems.length} things to fix)` : ''}` : '')
}

async function suggest(row, s, l, i) {
  row.querySelector('.choices')?.remove()
  const box = make('div', { className: 'choices' }, make('p', { textContent: 'Trying other lines…' }))
  row.append(box)
  const { text, from, to, lang, form, stanzas } = poem
  const brief = { text: text || poem.title, from, to, lang, form }
  try {
    const lines = poet() === 'site'
      ? (await (await site({ ...brief, stanzas, line: i })).json()).lines
      : await rewriteLine(ai, brief, stanzas, i)
    box.replaceChildren(...lines.map(line => make('button', {
      type: 'button', className: 'quiet', textContent: line,
      onclick: () => { row.querySelector('span').textContent = poem.stanzas[s][l] = line; box.remove(); measure() },
    })), make('button', { type: 'button', className: 'quiet', textContent: 'Keep the line as it is', onclick: () => box.remove() }))
  } catch (e) {
    box.replaceChildren(make('p', { textContent: e.message }))
  }
}

// ---------------------------------------------------------------- recital
let recital = null

async function recite() {
  const lines = [poem.title, ...poem.stanzas.flat()]
  const voice = window.speechSynthesis?.getVoices().find(v => v.lang.toLowerCase().startsWith(poem.lang))
  const run = recital = { paused: false }
  const pace = { sadness: [0.78, 0.85], fear: [0.85, 0.95], anger: [1, 0.8], joy: [1, 1.15], wonder: [0.85, 1.1] }
  document.body.classList.add('reciting')
  $('pause').textContent = 'Pause'
  $('stage').showModal()
  for (const [i, line] of lines.entries()) {
    const done = i / (lines.length - 1)
    ink.move(done)
    ink.touch(innerWidth / 2, innerHeight / 2, 0.35)
    const feeling = done < 0.55 ? poem.from : poem.to
    if (sound.feeling !== feeling) sound.play(feeling, 2)
    $('spoken').lang = poem.lang
    $('spoken').className = i ? '' : 'name'
    $('spoken').setAttribute('aria-label', line)
    let n = 0
    $('spoken').replaceChildren(...line.split(/(\s+)/).filter(Boolean).map(w => {
      if (!w.trim()) return ' '
      const word = make('span', { textContent: w, ariaHidden: 'true' })
      word.style.animationDelay = `${n++ * 0.13}s`
      return word
    }))
    if (voice) {
      const [rate, pitch] = pace[feeling] || [0.9, 1]
      await new Promise(next => {
        const u = Object.assign(new SpeechSynthesisUtterance(line), { voice, lang: voice.lang, rate, pitch, onend: next, onerror: next })
        run.said = u // Chrome drops the end event if nothing holds the utterance
        speechSynthesis.speak(u)
      })
      if (recital === run) await wait(i ? 500 : 900)
    } else {
      await wait(1500 + line.length * 55)
    }
    while (run.paused && recital === run) await wait(120)
    if (recital !== run) return
  }
  await wait(1200)
  if (recital === run) $('stage').close()
}

function stopReciting() {
  recital = null
  window.speechSynthesis?.cancel()
  document.body.classList.remove('reciting')
  ink.move(0.5)
  if (poem) sound.play(poem.from)
}

// ---------------------------------------------------------------- keeping and sharing
const plain = () => [poem.title, '', ...poem.stanzas.flatMap(s => [...s, ''])].join('\n').trim()

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); tell(done) } catch { tell('Your browser blocked copying. Select the text and copy it by hand.') }
}

async function saveImage() {
  await document.fonts.ready
  const [w, pad] = [1080, 96]
  const c = document.createElement('canvas')
  const x = c.getContext('2d')
  const face = getComputedStyle(document.documentElement).getPropertyValue('--verse')
  const lines = poem.stanzas.flat()
  let size = 46
  const widest = () => { x.font = `${size}px ${face}`; return Math.max(...lines.map(l => x.measureText(l).width)) }
  while (size > 22 && widest() > w - 2 * pad) size--
  const step = size * 1.6
  const h = Math.max(1350, Math.ceil(330 + lines.length * step + poem.stanzas.length * step * 0.7 + pad))
  c.width = w
  c.height = h
  if (!ink.paintOnto(x, w, h)) {
    const g = x.createLinearGradient(0, h * 0.1, 0, h * 0.95)
    g.addColorStop(0, COLOURS[poem.from])
    g.addColorStop(1, COLOURS[poem.to])
    x.fillStyle = g
    x.fillRect(0, 0, w, h)
  }
  x.fillStyle = '#14110f'
  x.font = `64px ${face}`
  x.fillText(poem.title, pad, 190, w - 2 * pad)
  x.font = `${size}px ${face}`
  let y = 190 + 120
  for (const stanza of poem.stanzas) {
    for (const line of stanza) { x.fillText(line, pad, y, w - 2 * pad); y += step }
    y += step * 0.7
  }
  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = 'poem.png'
  a.click()
}

const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unpack = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))
const slim = ({ title, stanzas, text, from, to, lang, form }) => ({ title, stanzas, text, from, to, lang, form })
const valid = p => p && EMOTIONS[p.from] && EMOTIONS[p.to] && LANGUAGES[p.lang] && FORMS[p.form]
  && Array.isArray(p.stanzas) && p.stanzas.length && p.stanzas.every(s => Array.isArray(s) && s.every(l => typeof l === 'string'))

function openShared() {
  if (!location.hash.startsWith('#p=')) return
  try {
    const p = unpack(location.hash.slice(3))
    if (!valid(p)) throw new Error('bad link')
    document.body.classList.add('shared')
    $('own').hidden = false
    show({ ...slim(p), title: String(p.title || ''), text: String(p.text || '') })
  } catch { $('status').textContent = 'That poem link is incomplete. Ask for it again.' }
}

function listKept() {
  const kept = store.get('kept', [])
  $('kept-list').replaceChildren(...kept.map((p, i) => {
    const swatch = make('i')
    swatch.style.background = `linear-gradient(in oklab, ${COLOURS[p.from]}, ${COLOURS[p.to]})`
    const open = make('button', { className: 'quiet', onclick: () => { $('kept').close(); show(p) } }, swatch, make('span', { textContent: `${p.title}: ${p.stanzas[0][0]}` }))
    const drop = make('button', { className: 'quiet', textContent: 'Delete', onclick: () => { store.set('kept', kept.filter((_, j) => j !== i)); listKept() } })
    drop.setAttribute('aria-label', `Delete ${p.title}`)
    return make('li', {}, open, drop)
  }))
  if (!kept.length) $('kept-list').textContent = 'Nothing here yet. Press Keep under a poem you like.'
}

// ---------------------------------------------------------------- choosing the poet
const ABOUT = {
  site: 'Writes about your exact words, in 11 languages. What you write is sent to this site and to Groq, which runs the model.',
  device: 'Picks from original couplets and haiku in English, Hindi and Spanish. Works offline.',
  ollama: 'Runs on your own computer. Ollama has to allow this page (OLLAMA_ORIGINS).',
}

function showProvider(id) {
  const p = PROVIDERS[id]
  $('about').textContent = ABOUT[id] || "What you write goes from your browser straight to this service. Don't save a key on a shared computer."
  $('ai-fields').hidden = id === 'device' || id === 'site'
  $('key-row').hidden = $('key-link').hidden = $('remember-row').hidden = !p.keys
  $('key-link').replaceChildren()
  if (p.keys) $('key-link').append(make('a', { href: p.keys, target: '_blank', rel: 'noopener', textContent: 'Get a key' }))
  $('model').value = id === ai?.provider && ai.model ? ai.model : p.model || ''
  $('key').value = id === ai?.provider ? ai.key : ''
  $('ai-status').textContent = ''
}

async function savePoet() {
  const next = { provider: $('provider').value, key: $('key').value.trim(), model: $('model').value.trim() }
  const own = !['site', 'device'].includes(next.provider)
  if (PROVIDERS[next.provider].keys && !next.key) return void ($('ai-status').textContent = 'Paste a key first.')
  if (own) {
    $('ai-status').textContent = 'Checking…'
    $('save-ai').disabled = true
    try {
      await ask(next, [{ role: 'user', content: 'Reply with the word ready.' }])
    } catch (e) {
      return void ($('ai-status').textContent = e.message)
    } finally {
      $('save-ai').disabled = false
    }
  }
  ai = next
  store.set('ai', $('remember').checked || !PROVIDERS[next.provider].keys ? ai : null)
  fillMenus()
  $('ai-status').textContent = 'Done. This poet writes from now on.'
}

// ---------------------------------------------------------------- start
$('from').append(...Object.keys(EMOTIONS).map(e => option(e, e)))
$('to').append(option('stay', 'stay there'), ...Object.keys(EMOTIONS).map(e => option(e, `move towards ${e}`)))
fillMenus()
map.set('joy', 'joy')

const grow = () => {
  if (CSS.supports('field-sizing', 'content')) return
  $('feeling').style.height = 'auto'
  $('feeling').style.height = `${$('feeling').scrollHeight}px`
}
const fill = text => { $('feeling').value = text; grow(); read() }
$('starters').append(...STARTERS.map(text => make('button', { type: 'button', className: 'quiet', textContent: text, onclick: () => { fill(text); $('feeling').focus() } })))

let timer
$('feeling').addEventListener('input', () => {
  grow()
  const box = $('feeling').getBoundingClientRect()
  ink.touch(box.left + Math.random() * box.width, box.bottom, 0.16)
  clearTimeout(timer)
  timer = setTimeout(read, 120)
})
$('feeling').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); clearTimeout(timer); read(); write() } })
addEventListener('pointerdown', e => ink.touch(e.clientX, e.clientY))
$('from').onchange = $('to').onchange = follow
$('lang').onchange = () => { languageChosen = true }
$('form').onsubmit = e => { e.preventDefault(); write() }
$('again').onclick = write
$('sound').onclick = () => {
  const on = sound.toggle()
  $('sound').textContent = on ? 'Sound on' : 'Sound off'
  $('sound').setAttribute('aria-pressed', on)
}
$('recite').onclick = recite
$('leave').onclick = () => $('stage').close()
$('stage').addEventListener('close', stopReciting)
$('pause').onclick = () => {
  if (!recital) return
  recital.paused = !recital.paused
  speechSynthesis?.[recital.paused ? 'pause' : 'resume']()
  $('pause').textContent = recital.paused ? 'Carry on' : 'Pause'
}
$('image').onclick = saveImage
$('copy').onclick = () => copy(plain(), 'Copied.')
$('share').onclick = () => copy(`${location.href.split('#')[0]}#p=${pack(slim(poem))}`, 'Link copied. It holds the whole poem and the words you wrote, so share it with care.')
$('keep').onclick = () => tell(store.set('kept', [slim(poem), ...store.get('kept', [])].slice(0, 100)) ? 'Kept on this device.' : 'This browser blocked saving.')
$('metre').onchange = () => $('lines').classList.toggle('metre', $('metre').checked)
$('own').onclick = () => { history.replaceState(null, '', location.pathname); document.body.classList.remove('shared'); $('own').hidden = $('poem').hidden = true; $('feeling').focus(); scrollTo(0, 0) }
$('open-kept').onclick = () => { listKept(); $('kept').showModal() }
$('open-ai').onclick = () => {
  $('provider').replaceChildren(...Object.entries(PROVIDERS).filter(([k]) => k !== 'site' || siteReady).map(([k, p]) => option(k, p.name)))
  $('provider').value = poet()
  $('remember').checked = !!store.get('ai', null)?.key
  showProvider(poet())
  $('ai').showModal()
}
$('provider').onchange = () => showProvider($('provider').value)
$('save-ai').onclick = savePoet

const Listener = window.SpeechRecognition || window.webkitSpeechRecognition
if (Listener) {
  let ear = null
  $('mic').hidden = false
  $('mic').onclick = () => {
    if (ear) return ear.stop()
    const before = $('feeling').value.trim()
    ear = Object.assign(new Listener(), { lang: SPEECH[$('lang').value], interimResults: true })
    ear.onresult = e => fill([before, [...e.results].map(r => r[0].transcript).join('')].filter(Boolean).join(' ').slice(0, 600))
    ear.onerror = e => { $('status').textContent = e.error === 'not-allowed' ? 'Allow the microphone to speak instead of typing.' : 'I did not catch that. Try again.' }
    ear.onend = () => { ear = null; $('mic').textContent = 'Speak instead'; $('mic').classList.remove('live') }
    ear.start()
    $('status').textContent = ''
    $('mic').textContent = `Listening in ${LANGUAGES[$('lang').value]}. Tap to stop`
    $('mic').classList.add('live')
  }
}
addEventListener('hashchange', openShared)
openShared()
grow()

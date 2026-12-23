import { Reader, inCrisis } from './emotion.js'
import { check, loadRhymes, measured } from './verse.js'
import { BUILT_IN, EMOTIONS, FORMS, LANGUAGES, PROVIDERS, ask, compose, writeWithAI } from './writer.js'

const $ = id => document.getElementById(id)
const COLOURS = { joy: '#ffc31f', love: '#ff94ab', gratitude: '#93cf74', hope: '#90d4ff', sadness: '#8aa6f0', anger: '#ff7355', fear: '#bda3ea', wonder: '#54d3c2' }
const PLAIN = '#e6e8eb'
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } },
}

let reader = null
let poem = null // { title, stanzas, text, from, to, lang, form }
let languageChosen = false // once they pick a language, stop guessing it
let ai = store.get('ai', { provider: 'device', key: '', model: '' })
if (!PROVIDERS[ai.provider]) ai = { provider: 'device', key: '', model: '' }

const ready = Promise.all([
  fetch('model/meta.json').then(r => r.json()),
  fetch('model/weights.bin').then(r => r.arrayBuffer()),
]).then(([meta, weights]) => { reader = new Reader(meta, weights); read() })
const rhymesReady = fetch('data/rhymes.txt').then(r => r.text()).then(loadRhymes)
ready.catch(() => { $('reading').textContent = 'The emotion reader did not load. Pick a starting emotion yourself, or reload the page.' })
rhymesReady.catch(() => {})

// ---------------------------------------------------------------- reading the feeling
const option = (value, label, disabled) => Object.assign(document.createElement('option'), { value, textContent: label, disabled })

function fillMenus() {
  const online = ai.provider !== 'device'
  const keep = { lang: $('lang').value || 'en', shape: $('shape').value || 'couplets' }
  const menu = (names, allowed) => Object.entries(names).map(([k, n]) => {
    const locked = !online && !allowed.includes(k)
    return option(k, locked ? `${n} (needs AI)` : n, locked)
  })
  $('lang').replaceChildren(...menu(LANGUAGES, BUILT_IN.languages))
  $('shape').replaceChildren(...menu(Object.fromEntries(Object.entries(FORMS).map(([k, f]) => [k, f.name.toLowerCase()])), BUILT_IN.forms))
  $('lang').value = online || BUILT_IN.languages.includes(keep.lang) ? keep.lang : 'en'
  $('shape').value = online || BUILT_IN.forms.includes(keep.shape) ? keep.shape : 'couplets'
}

function paint(from, to) {
  const root = document.documentElement.style
  root.setProperty('--a', COLOURS[from] || PLAIN)
  root.setProperty('--b', COLOURS[to] || COLOURS[from] || PLAIN)
}
const destination = () => $('to').value === 'stay' ? $('from').value : $('to').value

function read() {
  const text = $('feeling').value.trim()
  $('care').hidden = !inCrisis(text)
  if (!text || !reader || !$('care').hidden) {
    $('reading').textContent = ''
    return paint()
  }
  if (!languageChosen) $('lang').value = /[\u0900-\u097f]/.test(text) ? 'hi' : /[ñ¿¡áéíóú]|\b(estoy|tengo|siento|quiero|muy|hoy)\b/i.test(text) ? 'es' : 'en'
  const { found, best, clues } = reader.read(text)
  const names = found.slice(0, 2).map(f => f.name)
  $('from').value = best.name
  if (names.length) {
    $('reading').textContent = `This reads as ${names.join(', with some ')}.${clues.length ? ` What gave it away: ${clues.join(', ')}.` : ''}`
  } else {
    $('reading').textContent = `Hard to tell from this. ${best.name[0].toUpperCase() + best.name.slice(1)} is the closest guess, and you can change it below.`
  }
  paint(best.name, $('to').value === 'stay' ? names[1] || best.name : $('to').value)
}

// ---------------------------------------------------------------- writing
async function write() {
  const text = $('feeling').value.trim()
  if (inCrisis(text)) return $('care').scrollIntoView({ behavior: 'smooth' })
  const brief = { text, from: $('from').value, to: destination(), lang: $('lang').value, form: $('shape').value }
  const useAI = ai.provider !== 'device'
  if (!text && useAI) {
    $('status').textContent = 'Write a few words about how you feel first.'
    return $('feeling').focus()
  }
  speechSynthesis?.cancel()
  $('drafts').replaceChildren()
  $('write').disabled = $('again').disabled = true
  try {
    if (useAI) {
      $('status').textContent = 'Writing the first draft…'
      await rhymesReady.catch(() => {})
      const made = await writeWithAI(ai, brief, ({ n, problems }) => {
        const li = document.createElement('li')
        li.textContent = problems.length ? `Sent back. ${problems.slice(0, 2).join(' ')}${problems.length > 2 ? ` And ${problems.length - 2} more.` : ''}` : 'Passed every check.'
        $('drafts').append(li)
        $('status').textContent = problems.length && n < 3 ? `Fixing draft ${n}…` : ''
      })
      show({ ...brief, ...made })
    } else {
      show({ ...brief, ...compose(brief) })
    }
    $('status').textContent = ''
  } catch (e) {
    $('status').textContent = e.message
  } finally {
    $('write').disabled = $('again').disabled = false
  }
}

function show(next, scroll = true) {
  poem = next
  paint(poem.from, poem.to)
  $('title').textContent = poem.title
  $('epigraph').textContent = poem.text ? `“${poem.text}”` : ''
  $('epigraph').hidden = !poem.text
  $('lines').lang = poem.lang
  $('lines').dir = 'auto'
  let i = 0
  $('lines').replaceChildren(...poem.stanzas.map((stanza, s) => {
    const box = Object.assign(document.createElement('div'), { className: 'stanza' })
    stanza.forEach((text, l) => {
      const row = Object.assign(document.createElement('div'), { className: 'line' })
      row.style.animationDelay = `${i++ * 0.16}s`
      const span = Object.assign(document.createElement('span'), { textContent: text, spellcheck: false })
      span.contentEditable = 'true'
      span.setAttribute('role', 'textbox')
      span.setAttribute('aria-label', `Line ${i}`)
      span.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); span.blur() } })
      span.addEventListener('input', () => { poem.stanzas[s][l] = span.textContent.replace(/\s+/g, ' '); measure() })
      row.append(span, document.createElement('output'))
      box.append(row)
    })
    return box
  }))
  $('poem').hidden = false
  rhymesReady.catch(() => {}).then(measure)
  if (scroll) $('poem').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

function measure() {
  const { lines, problems } = check(poem.stanzas.flat(), poem.form, poem.lang)
  document.querySelectorAll('.line output').forEach((out, i) => {
    const l = lines[i]
    out.textContent = l.count === null ? '' : `${l.count}${l.target ? ` of ${l.target}` : ''}${l.rhyme === false ? ', no rhyme' : ''}`
    out.className = l.ok && l.rhyme !== false ? '' : 'off'
  })
  const metred = FORMS[poem.form].metre || FORMS[poem.form].pattern
  $('verdict').textContent = !metred ? '' : !measured(poem.lang)
    ? `The metre checker doesn't know ${LANGUAGES[poem.lang]} yet, so this one is unchecked.`
    : problems.length ? `${problems[0]}${problems.length > 1 ? ` (${problems.length} things to fix)` : ''}` : ''
}

// ---------------------------------------------------------------- what you can do with a poem
const plain = () => [poem.title, '', ...poem.stanzas.flatMap(s => [...s, ''])].join('\n').trim()

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); say(done) } catch { say('Your browser blocked copying. Select the text and copy it by hand.') }
}
const say = text => { $('verdict').textContent = text }

function speak() {
  if (!window.speechSynthesis) return say('This browser cannot read aloud.')
  if (speechSynthesis.speaking) return speechSynthesis.cancel()
  const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith(poem.lang))
  if (!voice) return say(`This device has no ${LANGUAGES[poem.lang]} voice installed.`)
  const pace = { sadness: [0.78, 0.85], fear: [0.85, 0.95], anger: [1, 0.8], joy: [1, 1.15], wonder: [0.85, 1.1] }
  const rows = [...document.querySelectorAll('.line')]
  const all = poem.stanzas.flat()
  all.forEach((line, i) => {
    const [rate, pitch] = pace[i < all.length / 2 ? poem.from : poem.to] || [0.9, 1]
    const u = Object.assign(new SpeechSynthesisUtterance(line), { voice, lang: voice.lang, rate, pitch })
    u.onstart = () => rows[i].classList.add('said')
    u.onend = u.onerror = () => { rows[i].classList.remove('said'); if (i === all.length - 1) $('speak').textContent = 'Read aloud' }
    speechSynthesis.speak(u)
  })
  $('speak').textContent = 'Stop reading'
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
  const g = x.createLinearGradient(0, h * 0.1, 0, h * 0.95)
  g.addColorStop(0, COLOURS[poem.from])
  g.addColorStop(1, COLOURS[poem.to])
  x.fillStyle = g
  x.fillRect(0, 0, w, h)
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
    if (valid(p)) show({ ...slim(p), title: String(p.title || ''), text: String(p.text || '') })
  } catch { $('status').textContent = 'That poem link is incomplete. Ask for it again.' }
}

function listKept() {
  const kept = store.get('kept', [])
  $('kept-list').replaceChildren(...kept.map((p, i) => {
    const li = document.createElement('li')
    const open = Object.assign(document.createElement('button'), { className: 'quiet', textContent: `${p.title}: ${p.stanzas[0][0]}` })
    open.onclick = () => { $('kept').close(); show(p) }
    const drop = Object.assign(document.createElement('button'), { className: 'quiet', textContent: 'Delete' })
    drop.setAttribute('aria-label', `Delete ${p.title}`)
    drop.onclick = () => { store.set('kept', kept.filter((_, j) => j !== i)); listKept() }
    li.append(open, drop)
    return li
  }))
  if (!kept.length) $('kept-list').textContent = 'Nothing here yet. Press Keep under a poem you like.'
}

// ---------------------------------------------------------------- AI settings
function showProvider(id) {
  const p = PROVIDERS[id]
  $('ai-fields').hidden = id === 'device'
  $('key-row').hidden = $('key-link').hidden = !p.keys
  $('key-link').replaceChildren()
  if (p.keys) $('key-link').append(Object.assign(document.createElement('a'), { href: p.keys, target: '_blank', rel: 'noopener', textContent: 'Get a key' }))
  $('model').value = id === ai.provider && ai.model ? ai.model : p.model || ''
  $('key').value = id === ai.provider ? ai.key : ''
  $('ai-status').textContent = ''
}

async function saveAI() {
  const next = { provider: $('provider').value, key: $('key').value.trim(), model: $('model').value.trim() }
  if (PROVIDERS[next.provider].keys && !next.key) return void ($('ai-status').textContent = 'Paste a key first.')
  if (next.provider !== 'device') {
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
  store.set('ai', $('remember').checked || next.provider === 'ollama' ? ai : { provider: 'device', key: '', model: '' })
  fillMenus()
  $('ai-status').textContent = next.provider === 'device' ? 'Saved. The built-in poet will write.' : 'Connected.'
}

// ---------------------------------------------------------------- start
$('from').append(...Object.keys(EMOTIONS).map(e => option(e, e)))
$('to').append(option('stay', 'stay there'), ...Object.keys(EMOTIONS).map(e => option(e, `move towards ${e}`)))
$('provider').append(...Object.entries(PROVIDERS).map(([k, p]) => option(k, p.name)))
fillMenus()

const grow = () => {
  if (CSS.supports('field-sizing', 'content')) return
  $('feeling').style.height = 'auto'
  $('feeling').style.height = `${$('feeling').scrollHeight}px`
}
let timer
$('feeling').addEventListener('input', () => { grow(); clearTimeout(timer); timer = setTimeout(read, 120) })
$('feeling').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); clearTimeout(timer); read(); write() } })
$('from').onchange = $('to').onchange = () => paint($('from').value, destination())
$('lang').onchange = () => { languageChosen = true }
$('form').onsubmit = e => { e.preventDefault(); write() }
$('again').onclick = write
$('speak').onclick = speak
$('image').onclick = saveImage
$('copy').onclick = () => copy(plain(), 'Copied.')
$('share').onclick = () => copy(`${location.href.split('#')[0]}#p=${pack(slim(poem))}`, 'Link copied. It holds the whole poem and the words you wrote, so share it with care.')
$('keep').onclick = () => say(store.set('kept', [slim(poem), ...store.get('kept', [])].slice(0, 100)) ? 'Kept on this device.' : 'This browser blocked saving.')
$('metre').onchange = () => $('lines').classList.toggle('metre', $('metre').checked)
$('open-kept').onclick = () => { listKept(); $('kept').showModal() }
$('open-ai').onclick = () => { $('provider').value = ai.provider; $('remember').checked = !!store.get('ai', {}).key; showProvider(ai.provider); $('ai').showModal() }
$('provider').onchange = () => showProvider($('provider').value)
$('save-ai').onclick = saveAI
window.addEventListener('hashchange', openShared)
openShared()
grow()

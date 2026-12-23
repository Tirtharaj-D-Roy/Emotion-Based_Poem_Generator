// Runs on Vercel. Keeps the Groq key on the server and streams each draft as one line of JSON.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inCrisis } from '../js/emotion.js'
import { loadRhymes } from '../js/verse.js'
import { EMOTIONS, FORMS, LANGUAGES, rewriteLine, writeWithAI } from '../js/writer.js'

loadRhymes(readFileSync(join(process.cwd(), 'data', 'rhymes.txt'), 'utf8'))

const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'] // each has its own free limit
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

// A light brake for one visitor. It lives in memory, so it resets when the function restarts.
const seen = new Map()
function tooMany(request) {
  const who = request.headers.get('x-real-ip') || 'unknown'
  const now = Date.now()
  const recent = (seen.get(who) || []).filter(t => now - t < 60000)
  if (seen.size > 5000) seen.clear()
  seen.set(who, [...recent, now])
  return recent.length >= 6
}

function readBrief(body) {
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  const { from, to, lang, form } = body || {}
  const known = Object.hasOwn(EMOTIONS, from) && Object.hasOwn(EMOTIONS, to) && Object.hasOwn(LANGUAGES, lang) && Object.hasOwn(FORMS, form)
  return text && text.length <= 600 && known ? { text, from, to, lang, form } : null
}

function readStanzas(body) {
  const ok = Array.isArray(body.stanzas) && body.stanzas.length <= 8
    && body.stanzas.every(s => Array.isArray(s) && s.length && s.every(l => typeof l === 'string' && l.length <= 160))
  const count = ok ? body.stanzas.flat().length : 0
  return count && count <= 24 && Number.isInteger(body.line) && body.line >= 0 && body.line < count ? body.stanzas : null
}

async function withModels(run) {
  for (const [i, model] of MODELS.entries()) {
    try {
      return await run({ provider: 'groq', key: process.env.GROQ_API_KEY, model })
    } catch (e) {
      if (e.status !== 429 || i === MODELS.length - 1) throw e
    }
  }
}

// Visitors can't act on a key problem, so they never see one.
function explain(e) {
  if (e.status === 429) return 'The AI poet has reached its free limit for now.'
  if (e.status) {
    console.error('Groq returned', e.status)
    return 'The AI poet is not available right now.'
  }
  return e.message
}

export function GET() {
  return json({ ready: !!process.env.GROQ_API_KEY })
}

export async function POST(request) {
  if (!process.env.GROQ_API_KEY) return json({ error: 'The AI poet is not set up yet.' }, 503)
  const origin = request.headers.get('origin')
  if (!origin || new URL(origin).host !== request.headers.get('host')) return json({ error: 'Open the site to write a poem.' }, 403)
  if (tooMany(request)) return json({ error: 'That was a lot of poems in a minute. Wait a moment.' }, 429)
  const body = await request.json().catch(() => null)
  const brief = readBrief(body)
  if (!brief) return json({ error: 'That request was not understood.' }, 400)
  if (inCrisis(brief.text)) return json({ error: 'Please talk to someone now.', care: true }, 400)

  if (body.stanzas) {
    const stanzas = readStanzas(body)
    if (!stanzas) return json({ error: 'That request was not understood.' }, 400)
    try {
      return json({ lines: await withModels(ai => rewriteLine(ai, brief, stanzas, body.line)) })
    } catch (e) {
      return json({ error: explain(e) }, 502)
    }
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = o => controller.enqueue(encoder.encode(JSON.stringify(o) + '\n'))
      try {
        send({ poem: await withModels(ai => writeWithAI(ai, brief, draft => send({ draft }))) })
      } catch (e) {
        send({ error: explain(e) })
      }
      controller.close()
    },
  })
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } })
}

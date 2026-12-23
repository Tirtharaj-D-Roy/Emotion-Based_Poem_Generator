// The feeling map: eight feelings in a ring. Dot size is how strongly the model reads each one.
// Tap a feeling to go there, or drag from one to another.
import { COLOURS } from './ink.js'

const ORDER = ['joy', 'love', 'gratitude', 'hope', 'wonder', 'fear', 'sadness', 'anger']
const NS = 'http://www.w3.org/2000/svg'
const [C, R] = [190, 112]
const make = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
  parent?.append(n)
  return n
}
const at = name => {
  const angle = ORDER.indexOf(name) / ORDER.length * 2 * Math.PI - Math.PI / 2
  return [C + R * Math.cos(angle), C + R * Math.sin(angle)]
}

export class FeelingMap {
  constructor(host, onChange) {
    this.onChange = onChange
    this.svg = make('svg', { viewBox: '0 0 380 380', role: 'group', 'aria-label': 'Feeling map' }, host)
    this.path = make('path', { class: 'journey', fill: 'none' }, this.svg)
    this.guide = make('path', { class: 'guide', fill: 'none' }, this.svg)
    this.dots = {}
    for (const name of ORDER) {
      const [x, y] = at(name)
      const g = make('g', { class: 'feeling', tabindex: 0, role: 'button', transform: `translate(${x} ${y})` }, this.svg)
      make('circle', { r: 32, class: 'reach' }, g)
      const dot = make('circle', { r: 9, class: 'dot', fill: COLOURS[name] }, g)
      const out = (R + (ORDER.indexOf(name) % 4 === 2 ? 66 : 48)) / R
      const label = make('text', { x: (x - C) * (out - 1), y: (y - C) * (out - 1) + 6, 'text-anchor': 'middle' }, g)
      label.textContent = name
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.go(name) } })
      this.dots[name] = { g, dot }
    }
    this.svg.addEventListener('pointerdown', e => {
      const name = this.near(e)
      if (!name) return
      this.start = name
      this.svg.setPointerCapture(e.pointerId)
    })
    this.svg.addEventListener('pointermove', e => {
      if (!this.start) return
      const [x, y] = this.point(e)
      const [a, b] = at(this.start)
      const far = Math.hypot(x - a, y - b) > 30
      this.guide.setAttribute('d', far ? `M${a} ${b}L${x} ${y}` : '')
    })
    this.svg.addEventListener('pointerup', e => {
      const end = this.near(e)
      if (this.start && end) end === this.start ? this.go(end) : this.onChange(this.start, end)
      this.start = null
      this.guide.setAttribute('d', '')
    })
    this.svg.addEventListener('pointercancel', () => { this.start = null; this.guide.setAttribute('d', '') })
  }

  point(e) {
    const box = this.svg.getBoundingClientRect()
    return [(e.clientX - box.left) / box.width * 380, (e.clientY - box.top) / box.height * 380]
  }

  near(e) {
    const [x, y] = this.point(e)
    const [name, d] = ORDER.map(n => [n, Math.hypot(at(n)[0] - x, at(n)[1] - y)]).sort((a, b) => a[1] - b[1])[0]
    return d < 52 ? name : null
  }

  go(name) { this.onChange(this.from, name) }

  strengths(p) { // p: { joy: 0.8, ... } or null
    for (const [name, { dot }] of Object.entries(this.dots)) dot.style.r = `${9 + 15 * (p?.[name] || 0) ** 1.4}px`
  }

  set(from, to) {
    this.from = from
    for (const [name, { g }] of Object.entries(this.dots)) {
      g.classList.toggle('from', name === from)
      g.classList.toggle('to', name === to)
      g.setAttribute('aria-label', name === from && from === to ? `${name}, the poem stays here` : name === from ? `${name}, the poem starts here` : name === to ? `${name}, the poem ends here` : `Take the poem to ${name}`)
    }
    const [[a, b], [x, y]] = [at(from), at(to)]
    this.path.setAttribute('d', from === to ? '' : `M${a} ${b}Q${(C * 2 + (a + x) / 2) / 3} ${(C * 2 + (b + y) / 2) / 3} ${x} ${y}`)
  }
}

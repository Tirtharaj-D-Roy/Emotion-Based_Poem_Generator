// Two emotions as two inks in water. Falls back to a plain CSS gradient without WebGL.

export const COLOURS = { joy: '#ffc31f', love: '#ff94ab', gratitude: '#93cf74', hope: '#90d4ff', sadness: '#8aa6f0', anger: '#ff7355', fear: '#bda3ea', wonder: '#54d3c2' }
const PLAIN = '#e4e6ea'
// how each feeling moves: speed, size of the swirls, tremble
const MOTION = { joy: [0.9, 1.5, 0], love: [0.45, 1.0, 0], gratitude: [0.4, 1.1, 0], hope: [0.5, 0.9, 0], sadness: [0.2, 0.8, 0], anger: [1.6, 2.2, 0.35], fear: [0.8, 2.6, 1], wonder: [0.6, 1.8, 0] }
const STILL = [0.15, 0.9, 0]

const FRAGMENT = `precision highp float;
uniform vec2 size; uniform float time, scale, tremble, shift, splash; uniform vec3 a, b; uniform vec2 finger;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., k = .5; for (int i = 0; i < 4; i++) { s += k * noise(p); p = p * 2.03 + 17.; k *= .5; } return s; }
vec3 rgb(vec3 c){ // from OKLab
  float l = c.x + .3963377774*c.y + .2158037573*c.z, m = c.x - .1055613458*c.y - .0638541728*c.z, s = c.x - .0894841775*c.y - 1.2914855480*c.z;
  l = l*l*l; m = m*m*m; s = s*s*s;
  vec3 v = vec3(4.0767416621*l - 3.3077115913*m + .2309699292*s, -1.2684380046*l + 2.6097574011*m - .3413193965*s, -.0041960863*l - .7034186147*m + 1.7076147010*s);
  v = clamp(v, 0., 1.);
  return mix(12.92*v, 1.055*pow(v, vec3(1./2.4)) - .055, step(.0031308, v)); }
void main(){
  vec2 uv = gl_FragCoord.xy / size, p = (gl_FragCoord.xy - .5*size) / min(size.x, size.y) * scale;
  p += tremble * .03 * vec2(noise(vec2(time*9., 1.)) - .5, noise(vec2(3., time*9.)) - .5);
  vec2 away = (gl_FragCoord.xy - finger) / min(size.x, size.y);
  p += away * splash * exp(-dot(away, away) * 14.) * 1.6;
  vec2 q = vec2(fbm(p + vec2(0., time*.12)), fbm(p + vec2(5.2, 1.3 - time*.1)));
  vec2 r = vec2(fbm(p + 2.6*q + vec2(1.7, 9.2) + time*.07), fbm(p + 2.6*q + vec2(8.3, 2.8) - time*.06));
  float n = fbm(p + 2.4*r);
  float m = smoothstep(.12, .88, (1. - uv.y) + (n - .47) * 1.7 + (shift - .5) * 1.7);
  vec3 c = mix(a, b, m);
  c.x += .035 * sin(3.14159*m) + (r.x - .47) * .13;
  c.yz *= 1. + .25 * sin(3.14159*m);
  gl_FragColor = vec4(rgb(c) + (hash(gl_FragCoord.xy + time) - .5) / 255., 1.);
}`

function oklab(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

export class Ink {
  constructor(canvas, still) {
    this.canvas = canvas
    this.still = still
    this.now = { a: oklab(PLAIN), b: oklab(PLAIN), motion: [...STILL], shift: 0.5 }
    this.goal = structuredClone(this.now)
    this.time = 40
    this.splash = 0
    this.finger = [0, 0]
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false })
    if (!gl || !this.build()) { canvas.hidden = true; this.gl = null; return }
    addEventListener('resize', () => this.fit())
    canvas.addEventListener('webglcontextlost', () => { this.gl = null; canvas.hidden = true })
    this.fit()
    this.last = performance.now()
    requestAnimationFrame(t => this.tick(t))
  }

  build() {
    const gl = this.gl
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.bindAttribLocation(program, 0, 'p')
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0)
    this.at = Object.fromEntries(['size', 'time', 'scale', 'tremble', 'shift', 'splash', 'a', 'b', 'finger'].map(n => [n, gl.getUniformLocation(program, n)]))
    return true
  }

  fit() { // the inks are soft, so a third of the screen's pixels is plenty
    const k = Math.min(1, 520 / Math.max(innerWidth, innerHeight))
    this.canvas.width = Math.round(innerWidth * k)
    this.canvas.height = Math.round(innerHeight * k)
    this.draw()
  }

  draw() {
    const { gl, at, now, canvas } = this
    if (!gl) return
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(at.size, canvas.width, canvas.height)
    gl.uniform1f(at.time, this.time)
    gl.uniform1f(at.scale, now.motion[1])
    gl.uniform1f(at.tremble, this.still ? 0 : now.motion[2])
    gl.uniform1f(at.shift, now.shift)
    gl.uniform1f(at.splash, this.splash)
    gl.uniform3fv(at.a, now.a)
    gl.uniform3fv(at.b, now.b)
    gl.uniform2f(at.finger, this.finger[0] * canvas.width, this.finger[1] * canvas.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  tick(t) {
    if (!this.gl) return
    requestAnimationFrame(n => this.tick(n))
    const dt = Math.min(0.1, (t - this.last) / 1000)
    if (dt < 0.03) return // about 30 frames a second
    this.last = t
    const { now, goal } = this
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 2.2)
    let moved = 0
    const step = (x, y) => { moved += Math.abs(y - x); return x + (y - x) * ease }
    for (const k of ['a', 'b', 'motion']) now[k] = now[k].map((v, i) => step(v, goal[k][i]))
    now.shift = step(now.shift, goal.shift)
    this.splash *= Math.exp(-dt * 2.5)
    if (!this.still) this.time += dt * now.motion[0]
    if (!this.still || moved > 0.001) this.draw()
  }

  pour(from, to = from) {
    const [a, b] = [COLOURS[from] || PLAIN, COLOURS[to] || PLAIN]
    this.goal.a = oklab(a)
    this.goal.b = oklab(b)
    const [m, n] = [MOTION[from] || STILL, MOTION[to] || STILL]
    this.goal.motion = m.map((v, i) => (v * 2 + n[i]) / 3)
    document.documentElement.style.setProperty('--a', a)
    document.documentElement.style.setProperty('--b', b)
  }

  move(share) { this.goal.shift = share } // 0 is all of the first ink, 1 all of the second

  touch(x, y, force = 0.5) {
    if (this.still) return
    this.finger = [x / innerWidth, 1 - y / innerHeight]
    this.splash = Math.min(1, this.splash + force)
  }

  paintOnto(context, w, h) {
    const { a, b } = this.goal
    if (!this.gl) return false
    const old = [this.canvas.width, this.canvas.height, this.now, this.splash]
    this.canvas.width = Math.round(w / 2)
    this.canvas.height = Math.round(h / 2)
    this.now = { ...this.goal, a, b, shift: 0.5 }
    this.splash = 0
    this.draw()
    context.drawImage(this.canvas, 0, 0, w, h)
    ;[this.canvas.width, this.canvas.height, this.now, this.splash] = old
    this.draw()
    return true
  }
}

// A small WebGL2 renderer with no libraries. It draws solid parts with a shadow, then the
// see-through parts, then the light that moves along the links.
import { VERTEX_SIZE, type Geometry, type Part } from './geometry'
import {
  FRAGMENT_SHADER,
  GLOW_FRAGMENT_SHADER,
  GLOW_VERTEX_SHADER,
  SHADOW_FRAGMENT_SHADER,
  SHADOW_VERTEX_SHADER,
  VERTEX_SHADER,
} from './shaders'
import { distanceTo, type Surface } from './surface'
import { add, length, lookAt, multiply, normalize, orthographic, perspective, scale, subtract, type Vec3 } from './vector'

const SHADOW_SIZE = 2048
/** The paint of every part sits in a 64 by 64 picture, one dot for each part. */
const PAINT_SIZE = 64
const BYTES = 32
/** A shadow wider than this belongs to a room. */
const ROOM = 30

export type Mesh = {
  vertexArray: WebGLVertexArrayObject
  vertexBuffer: WebGLBuffer
  indexBuffer: WebGLBuffer
  count: number
  parts: Part[]
  /** Set when a click has to meet the surface. Otherwise the box around each part is enough. */
  surface?: Surface
}

/** One placed object. `visible` and `dim` run from 0 to 1. */
export type Item = {
  mesh: Mesh
  offset: Vec3
  home: Vec3
  visible: number
  dim: number
  /** Drawn as a see-through shell. */
  ghost: boolean
  /** How far a solid object has turned to glass, from 0 to 1. */
  glass: number
  /** The first row of this object in the paint picture. */
  paintRow: number
  castsShadow: boolean
  isFloor: boolean
  /** Turned half way around, for a rack that faces the other way. */
  turned: boolean
  /** Stops a click from reaching what is behind it. */
  blocksClicks: boolean
  /** Set for light paths only. */
  light: Vec3 | null
  /** How much of a route is lit, from 0 to 1. Null draws the light as one piece. */
  grown: number | null
  /** How much wider this light gets for every unit of distance. */
  swell: number
}

export type Theme = { background: Vec3; ghost: Vec3; exposure: number; dark: boolean }
export type Frame = {
  eye: Vec3
  target: Vec3
  angle: number
  lightAngle: number
  shadowCenter: Vec3
  shadowRadius: number
  time: number
  theme: Theme
  /** Half the width of the soft shadow on the floor. */
  footprint: number
  /** How far past the model the view goes, or null for the usual distance. */
  reach: number | null
  /** The nearest thing to the camera that still shows, or null for a share of the distance. */
  closest: number | null
  /** Objects that come or go let the ones behind them show through. */
  melts: boolean
  glows: Glow[]
}
/** One bright dot: where it is, how wide, its color and how strong. */
export type Glow = { at: Vec3; width: number; rgb: Vec3; strength: number }
export type Hit = { item: Item; part: Part; distance: number }

type Program = { program: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null> }

export class Renderer {
  readonly items: Item[] = []
  shadowIsOld = true
  private cost = 0
  private unfinished: { sync: WebGLSync; start: number } | null = null
  private readonly canvas: HTMLCanvasElement
  private readonly gl: WebGL2RenderingContext
  private readonly main: Program
  private readonly shadow: Program
  private readonly glow: Program
  private readonly glowArray: WebGLVertexArrayObject
  private readonly glowBuffer: WebGLBuffer
  private readonly shadowTexture: WebGLTexture
  private readonly shadowFrame: WebGLFramebuffer
  private readonly paintTexture: WebGLTexture
  private readonly paintBytes = new Uint8Array(PAINT_SIZE * PAINT_SIZE * 4)
  /** The paint that a move started with, and a mix of both on the way. */
  private readonly lastPaint = new Uint8Array(PAINT_SIZE * PAINT_SIZE * 4)
  private readonly mixedPaint = new Uint8Array(PAINT_SIZE * PAINT_SIZE * 4)
  private readonly colorSheet: WebGLTexture
  private readonly surfaceSheet: WebGLTexture
  private readonly dot: [number, number]
  private view = new Float32Array(16)
  private nextRow = 0

  constructor(canvas: HTMLCanvasElement, sheets: { color: HTMLCanvasElement; surface: HTMLCanvasElement }) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL2 is not available')
    this.canvas = canvas
    this.gl = gl
    this.main = this.link(VERTEX_SHADER, FRAGMENT_SHADER)
    this.shadow = this.link(SHADOW_VERTEX_SHADER, SHADOW_FRAGMENT_SHADER)
    this.glow = this.link(GLOW_VERTEX_SHADER, GLOW_FRAGMENT_SHADER)
    this.glowArray = gl.createVertexArray()
    this.glowBuffer = gl.createBuffer()
    gl.bindVertexArray(this.glowArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuffer)
    for (const [index, offset] of [[0, 0], [1, 16]]) {
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, 4, gl.FLOAT, false, 32, offset)
    }
    gl.bindVertexArray(null)

    this.shadowTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
    this.shadowFrame = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFrame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTexture, 0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)

    this.paintTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.paintTexture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, PAINT_SIZE, PAINT_SIZE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)

    this.colorSheet = this.sheet(sheets.color, gl.SRGB8_ALPHA8)
    this.surfaceSheet = this.sheet(sheets.surface, gl.RGBA8)
    this.dot = [0.75 / sheets.color.width, 0.75 / sheets.color.height]
  }

  private link(vertexSource: string, fragmentSource: string): Program {
    const { gl } = this
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertexSource],
      [gl.FRAGMENT_SHADER, fragmentSource],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('The graphics card is not available')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader did not compile')
      }
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'The shaders did not link')
    }
    const uniforms: Program['uniforms'] = {}
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i += 1) {
      const name = gl.getActiveUniform(program, i)?.name
      if (name) uniforms[name] = gl.getUniformLocation(program, name)
    }
    return { program, uniforms }
  }

  private sheet(picture: HTMLCanvasElement, format: number) {
    const { gl } = this
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    // Keeps the panel drawings sharp when they are seen from the side.
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
    if (sharp) {
      const most: number = gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)
      gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, most))
    }
    return texture
  }

  /** Sends a shape to the graphics card. Pass the old mesh to replace its shape. */
  mesh(geometry: Geometry, old?: Mesh): Mesh {
    const { gl } = this
    const from = geometry.vertices
    const vertices = from.length / VERTEX_SIZE
    const buffer = new ArrayBuffer(vertices * BYTES)
    const floats = new Float32Array(buffer)
    const signed = new Int8Array(buffer)
    const bytes = new Uint8Array(buffer)
    for (let i = 0; i < vertices; i += 1) {
      const v = i * VERTEX_SIZE
      const float = i * (BYTES / 4)
      const byte = i * BYTES
      for (let k = 0; k < 3; k += 1) floats[float + k] = from[v + k]
      // Normal and shade as four small numbers from -127 to 127.
      for (let k = 0; k < 4; k += 1) signed[byte + 12 + k] = Math.round(from[v + 3 + k] * 127)
      floats[float + 4] = from[v + 7]
      floats[float + 5] = from[v + 8]
      for (let k = 0; k < 3; k += 1) bytes[byte + 24 + k] = from[v + 9 + k]
      for (let k = 0; k < 3; k += 1) bytes[byte + 27 + k] = from[v + 12 + k] * 255
      bytes[byte + 31] = from[v + 15]
    }

    const mesh = old ?? {
      vertexArray: gl.createVertexArray(),
      vertexBuffer: gl.createBuffer(),
      indexBuffer: gl.createBuffer(),
      count: 0,
      parts: [],
    }
    const usage = old ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW
    gl.bindVertexArray(mesh.vertexArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertexBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, buffer, usage)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geometry.triangles), usage)
    const attribute = (index: number, size: number, type: number, normalized: boolean, offset: number) => {
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, size, type, normalized, BYTES, offset)
    }
    attribute(0, 3, gl.FLOAT, false, 0)
    attribute(1, 4, gl.BYTE, true, 12)
    attribute(2, 2, gl.FLOAT, false, 16)
    attribute(3, 4, gl.UNSIGNED_BYTE, true, 24)
    attribute(4, 4, gl.UNSIGNED_BYTE, true, 28)
    gl.bindVertexArray(null)
    mesh.count = geometry.triangles.length
    mesh.parts = geometry.parts
    return mesh
  }

  place(mesh: Mesh, home: Vec3, extra: Partial<Item> = {}): Item {
    const item: Item = {
      mesh,
      home,
      offset: home,
      visible: 1,
      dim: 0,
      ghost: false,
      glass: 0,
      paintRow: this.nextRow,
      castsShadow: true,
      isFloor: false,
      turned: false,
      blocksClicks: false,
      light: null,
      grown: null,
      swell: 0,
      ...extra,
    }
    if (item.ghost) item.glass = 1
    this.nextRow += mesh.parts.length + 1
    if (this.nextRow > PAINT_SIZE * PAINT_SIZE) throw new Error('There are more parts than paint rows')
    this.items.push(item)
    return item
  }

  paint(item: Item, part: Part, rgb: Vec3, amount: number) {
    this.paintBytes.set([...rgb, Math.round(amount * 255)], (item.paintRow + part.id) * 4)
  }

  clearPaint() {
    this.paintBytes.fill(0)
  }

  sendPaint(bytes = this.paintBytes) {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.paintTexture)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PAINT_SIZE, PAINT_SIZE, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
  }

  /** Remembers what is on the screen now, so the next paint can grow out of it. */
  keepPaint() {
    this.lastPaint.set(this.mixedPaint)
  }

  /** Shows a mix of the last paint and the new one, with its own share for every object. */
  mixPaint(shareOf: (item: Item) => number) {
    const { lastPaint: a, paintBytes: b, mixedPaint: out } = this
    for (const item of this.items) {
      const share = shareOf(item)
      for (const { id } of item.mesh.parts) {
        const i = (item.paintRow + id) * 4
        const [from, to] = [a[i + 3] * (1 - share), b[i + 3] * share]
        const amount = from + to
        for (let k = 0; k < 3; k += 1) out[i + k] = amount ? (a[i + k] * from + b[i + k] * to) / amount : 0
        out[i + 3] = amount
      }
    }
    this.sendPaint(out)
  }

  resize(width: number, height: number, density: number) {
    const w = Math.max(1, Math.round(width * density))
    const h = Math.max(1, Math.round(height * density))
    if (this.canvas.width === w && this.canvas.height === h) return
    this.canvas.width = w
    this.canvas.height = h
  }

  /** False while the graphics card still works on the last picture. */
  isReady() {
    if (!this.unfinished) return true
    const { gl } = this
    const { sync, start } = this.unfinished
    if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return false
    gl.deleteSync(sync)
    this.unfinished = null
    this.cost = performance.now() - start
    return true
  }

  /** How long the graphics card took for the last picture, in milliseconds. Each picture counts once. */
  takeCost() {
    const { cost } = this
    this.cost = 0
    return cost
  }

  draw(frame: Frame) {
    const { gl } = this
    const start = performance.now()
    const { eye, target, lightAngle, shadowCenter, shadowRadius, theme } = frame
    const { uniforms } = this.main
    const shown = this.items.filter((item) => item.visible > 0.01)
    const solid = shown.filter((item) => item.glass < 0.99 && !item.light)
    const ghosts = shown.filter((item) => item.glass > 0.01 && !item.light)
    const lights = shown.filter((item) => item.light)

    const distance = length(subtract(eye, target))
    const aspect = this.canvas.width / this.canvas.height
    const reach = frame.reach ?? 60
    const near = Math.min(frame.closest ?? Infinity, Math.max(0.02, distance * 0.05))
    const lens = perspective(frame.angle, aspect, near, distance + reach)
    this.view = multiply(lens, lookAt(eye, target, [0, 1, 0]))
    const sin = Math.sin(lightAngle)
    const cos = Math.cos(lightAngle)
    const key = normalize([sin * 0.55 - cos * 0.5, 1.05, cos * 0.55 + sin * 0.5])
    const height = shadowRadius > ROOM ? shadowRadius * 1.6 : 45
    const fromLight = multiply(
      orthographic(shadowRadius, 1, 2 * height),
      lookAt(add(shadowCenter, scale(key, height)), shadowCenter, [0, 0, -1]),
    )

    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    if (this.shadowIsOld) this.drawShadow(solid, fromLight)

    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    const [red, green, blue] = theme.background.map((part) => part ** (1 / 2.2))
    gl.clearColor(red, green, blue, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.main.program)
    const textures = [
      [this.colorSheet, uniforms.uCol],
      [this.surfaceSheet, uniforms.uMat],
      [this.shadowTexture, uniforms.uShadow],
      [this.paintTexture, uniforms.uHi],
    ] as const
    textures.forEach(([texture, uniform], i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(uniform, i)
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.uniformMatrix4fv(uniforms.uVP, false, this.view)
    gl.uniformMatrix4fv(uniforms.uSM, false, fromLight)
    gl.uniform3fv(uniforms.uEye, eye)
    gl.uniform3fv(uniforms.uKey, key)
    gl.uniform3fv(uniforms.uBg, theme.background)
    gl.uniform3fv(uniforms.uGhostCol, theme.ghost)
    gl.uniform1f(uniforms.uLy, lightAngle)
    gl.uniform1f(uniforms.uExpo, theme.exposure)
    gl.uniform1f(uniforms.uTime, frame.time)
    gl.uniform1f(uniforms.uDark, theme.dark ? 1 : 0)
    gl.uniform1f(uniforms.uFoot, frame.footprint)
    gl.uniform2fv(uniforms.uTx, this.dot)

    const melting = (item: Item) => frame.melts && item.visible * (1 - item.glass) < 0.99
    gl.uniform1f(uniforms.uMelt, 0)
    for (const item of solid) if (!melting(item)) this.drawItem(item, item.isFloor ? 1 : 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    if (frame.melts) this.drawMelting(solid.filter(melting))
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    for (const item of ghosts) this.drawItem(item, 0, true)
    gl.depthFunc(gl.LESS)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    for (const item of lights) this.drawItem(item, item.grown === null ? 2 : 3)
    if (frame.glows.length) this.drawGlows(frame)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)

    if (this.unfinished) gl.deleteSync(this.unfinished.sync)
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    this.unfinished = sync && { sync, start }
    gl.flush()
  }

  private drawShadow(solid: Item[], fromLight: Float32Array) {
    const { gl } = this
    const { program, uniforms } = this.shadow
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFrame)
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(program)
    gl.uniformMatrix4fv(uniforms.uVP, false, fromLight)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.5, 2)
    for (const item of solid) {
      if (!item.castsShadow || item.visible <= 0.5) continue
      gl.uniform3fv(uniforms.uOff, item.offset)
      gl.uniform1f(uniforms.uTurn, item.turned ? -1 : 1)
      gl.bindVertexArray(item.mesh.vertexArray)
      gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.enable(gl.CULL_FACE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.shadowIsOld = false
  }

  /** Draws what comes or goes. Its nearest surface goes first, so its own far side stays hidden. */
  private drawMelting(items: Item[]) {
    const { gl } = this
    gl.depthFunc(gl.LEQUAL)
    gl.uniform1f(this.main.uniforms.uMelt, 1)
    for (const item of items) {
      gl.colorMask(false, false, false, false)
      this.drawItem(item, 0)
      gl.colorMask(true, true, true, true)
      this.drawItem(item, 0)
    }
    gl.uniform1f(this.main.uniforms.uMelt, 0)
  }

  /** Draws the pulses on the cables. */
  private drawGlows({ glows, eye, angle, theme }: Frame) {
    const { gl } = this
    const { program, uniforms } = this.glow
    const dots = new Float32Array(glows.length * 8)
    glows.forEach(({ at, width, rgb, strength }, i) => dots.set([...at, width, ...rgb, strength], i * 8))
    gl.useProgram(program)
    gl.uniformMatrix4fv(uniforms.uVP, false, this.view)
    gl.uniform3fv(uniforms.uEye, eye)
    gl.uniform1f(uniforms.uPixels, this.canvas.height / (2 * Math.tan(angle / 2)))
    gl.uniform1f(uniforms.uLeast, Math.max(5, (this.canvas.height / this.canvas.clientHeight || 1) * 7))
    gl.uniform1f(uniforms.uDark, theme.dark ? 1 : 0)
    if (theme.dark) gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.depthMask(false)
    gl.bindVertexArray(this.glowArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, dots, gl.DYNAMIC_DRAW)
    gl.drawArrays(gl.POINTS, 0, glows.length)
    gl.depthMask(true)
  }

  /** `mode` is 0 for a part, 1 for the floor, 2 for light in one piece and 3 for light that grows. */
  private drawItem(item: Item, mode: 0 | 1 | 2 | 3, asGlass = false) {
    const { gl } = this
    const { uniforms } = this.main
    gl.uniform1f(uniforms.uMode, mode)
    gl.uniform1f(uniforms.uGhost, asGlass ? 1 : 0)
    gl.uniform1f(uniforms.uVis, item.light ? item.visible : item.visible * (asGlass ? item.glass : 1 - item.glass))
    if (item.grown !== null) gl.uniform1f(uniforms.uHead, item.grown)
    gl.uniform1f(uniforms.uSwell, item.swell)
    gl.uniform1f(uniforms.uDim, item.dim)
    gl.uniform1f(uniforms.uBase, item.paintRow)
    gl.uniform3fv(uniforms.uOff, item.offset)
    gl.uniform1f(uniforms.uTurn, item.turned ? -1 : 1)
    if (item.light) gl.uniform3fv(uniforms.uFx, item.light)
    gl.bindVertexArray(item.mesh.vertexArray)
    gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0)
  }

  /** Where a point of the scene lands on a screen of this size. */
  project([x, y, z]: Vec3, width: number, height: number) {
    const m = this.view
    const depth = m[3] * x + m[7] * y + m[11] * z + m[15]
    const across = (m[0] * x + m[4] * y + m[8] * z + m[12]) / depth
    const up = (m[1] * x + m[5] * y + m[9] * z + m[13]) / depth
    return { x: (across * 0.5 + 0.5) * width, y: (0.5 - up * 0.5) * height }
  }

  /** The nearest part on a line from the eye, tested against the box around each part or its surface. */
  pick(eye: Vec3, direction: Vec3, accepts: (item: Item, part: Part) => boolean): Hit | null {
    let best: Hit | null = null
    for (const item of this.items) {
      if (item.visible < 0.5 || item.light || item.isFloor) continue
      if (item.blocksClicks && item.ghost) continue
      for (const part of item.mesh.parts) {
        if (!item.blocksClicks && (!part.name || !accepts(item, part))) continue
        let enter = 0
        let leave = 1e9
        for (let k = 0; k < 3; k += 1) {
          const side = item.turned && k !== 1 ? -1 : 1
          const start = eye[k] - item.offset[k]
          const one = (side * part.min[k] - start) / direction[k]
          const two = (side * part.max[k] - start) / direction[k]
          enter = Math.max(enter, Math.min(one, two))
          leave = Math.min(leave, Math.max(one, two))
        }
        if (enter > leave || (best && enter >= best.distance)) continue
        const corners = item.mesh.surface?.get(part.id)
        if (corners) {
          const side = item.turned ? -1 : 1
          const from: Vec3 = [side * (eye[0] - item.offset[0]), eye[1] - item.offset[1], side * (eye[2] - item.offset[2])]
          const distance = distanceTo(corners, from, [side * direction[0], direction[1], side * direction[2]])
          if (distance === null || (best && distance >= best.distance)) continue
          enter = distance
        }
        best = { item, part, distance: enter }
      }
    }
    return best?.item.blocksClicks ? null : best
  }

  /** Gives the graphics memory back when the visitor leaves the page. */
  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

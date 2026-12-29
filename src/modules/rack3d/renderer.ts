// A small WebGL2 renderer with no libraries. It draws solid parts with a shadow, then the
// see-through parts, then the light that moves along the links.
import { VERTEX_SIZE, type Geometry, type Part } from './geometry'
import {
  FRAGMENT_SHADER,
  SHADOW_FRAGMENT_SHADER,
  SHADOW_VERTEX_SHADER,
  VERTEX_SHADER,
} from './shaders'
import { add, length, lookAt, multiply, normalize, orthographic, perspective, scale, subtract, type Vec3 } from './vector'

const SHADOW_SIZE = 2048
/** The paint of every part sits in a 64 by 64 picture, one dot for each part. */
const PAINT_SIZE = 64
const BYTES = 32

export type Mesh = {
  vertexArray: WebGLVertexArrayObject
  vertexBuffer: WebGLBuffer
  indexBuffer: WebGLBuffer
  count: number
  parts: Part[]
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
  /** The first row of this object in the paint picture. */
  paintRow: number
  castsShadow: boolean
  isFloor: boolean
  /** Stops a click from reaching what is behind it. */
  blocksClicks: boolean
  /** Set for light paths only. */
  light: Vec3 | null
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
}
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
  private readonly shadowTexture: WebGLTexture
  private readonly shadowFrame: WebGLFramebuffer
  private readonly paintTexture: WebGLTexture
  private readonly paintBytes = new Uint8Array(PAINT_SIZE * PAINT_SIZE * 4)
  private readonly colorSheet: WebGLTexture
  private readonly surfaceSheet: WebGLTexture
  private readonly sheetSize: number
  private view = new Float32Array(16)
  private nextRow = 0

  constructor(canvas: HTMLCanvasElement, sheets: { color: HTMLCanvasElement; surface: HTMLCanvasElement }) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL2 is not available')
    this.canvas = canvas
    this.gl = gl
    this.main = this.link(VERTEX_SHADER, FRAGMENT_SHADER)
    this.shadow = this.link(SHADOW_VERTEX_SHADER, SHADOW_FRAGMENT_SHADER)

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
    this.sheetSize = sheets.color.width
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
      paintRow: this.nextRow,
      castsShadow: true,
      isFloor: false,
      blocksClicks: false,
      light: null,
      ...extra,
    }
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

  sendPaint() {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.paintTexture)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PAINT_SIZE, PAINT_SIZE, gl.RGBA, gl.UNSIGNED_BYTE, this.paintBytes)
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
    const solid = shown.filter((item) => !item.ghost && !item.light)
    const ghosts = shown.filter((item) => item.ghost && !item.light)
    const lights = shown.filter((item) => item.light)

    const distance = length(subtract(eye, target))
    const aspect = this.canvas.width / this.canvas.height
    const lens = perspective(frame.angle, aspect, Math.max(0.02, distance * 0.05), distance + 60)
    this.view = multiply(lens, lookAt(eye, target, [0, 1, 0]))
    const sin = Math.sin(lightAngle)
    const cos = Math.cos(lightAngle)
    const key = normalize([sin * 0.55 - cos * 0.5, 1.05, cos * 0.55 + sin * 0.5])
    const fromLight = multiply(
      orthographic(shadowRadius, 1, 90),
      lookAt(add(shadowCenter, scale(key, 45)), shadowCenter, [0, 0, -1]),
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
    gl.uniform2f(uniforms.uTx, 0.75 / this.sheetSize, 0.75 / this.sheetSize)

    for (const item of solid) this.drawItem(item, item.isFloor ? 1 : 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    for (const item of ghosts) this.drawItem(item, 0)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    for (const item of lights) this.drawItem(item, 2)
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
      gl.bindVertexArray(item.mesh.vertexArray)
      gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.enable(gl.CULL_FACE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.shadowIsOld = false
  }

  /** `mode` is 0 for a part, 1 for the floor and 2 for moving light. */
  private drawItem(item: Item, mode: 0 | 1 | 2) {
    const { gl } = this
    const { uniforms } = this.main
    gl.uniform1f(uniforms.uMode, mode)
    gl.uniform1f(uniforms.uGhost, item.ghost && !item.light ? 1 : 0)
    gl.uniform1f(uniforms.uVis, item.visible)
    gl.uniform1f(uniforms.uDim, item.dim)
    gl.uniform1f(uniforms.uBase, item.paintRow)
    gl.uniform3fv(uniforms.uOff, item.offset)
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

  /** The nearest part on a line from the eye, tested against the box around each part. */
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
          const start = eye[k] - item.offset[k]
          const one = (part.min[k] - start) / direction[k]
          const two = (part.max[k] - start) / direction[k]
          enter = Math.max(enter, Math.min(one, two))
          leave = Math.min(leave, Math.max(one, two))
        }
        if (enter <= leave && (!best || enter < best.distance)) best = { item, part, distance: enter }
      }
    }
    return best?.item.blocksClicks ? null : best
  }

  /** Gives the graphics memory back when the visitor leaves the page. */
  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

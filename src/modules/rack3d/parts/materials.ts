import type { Material } from '../geometry'
import { hexToRgb } from '../vector'

/** `metal`, `rough` and `glow` run from 0 to 1. Polished metal is metal 1 with a low roughness. */
export const material = (hex: string, metal: number, rough: number, glow = 0): Material => ({
  rgb: hexToRgb(hex),
  metal,
  rough,
  glow,
})

export const MAT = {
  gold: material('#b7a98a', 1, 0.36),
  steel: material('#b4b8bc', 1, 0.34),
  steel2: material('#83888e', 1, 0.46),
  dark: material('#1a1a1c', 0, 0.5),
  frame: material('#2a2a2d', 0.35, 0.42),
  black: material('#0f0f11', 0, 0.55),
  rubber: material('#17171a', 0, 0.75),
  hose: material('#a9acb0', 0, 0.5),
  pcb: material('#2f5522', 0, 0.45),
  pkg: material('#2b3a30', 0, 0.4),
  stiff: material('#b9bdc2', 1, 0.28),
  nick: material('#d4d6d8', 1, 0.2),
  copper: material('#c07f4d', 1, 0.25),
  orange: material('#e5512c', 0, 0.42),
  blue: material('#2f7fd6', 0, 0.35, 0.12),
  red: material('#d8433a', 0, 0.35, 0.12),
  yellow: material('#d9b430', 0, 0.4),
  white: material('#e8e6df', 0, 0.5),
  die: material('#5d7488', 1, 0.2),
  cap: material('#b7a071', 1, 0.35),
  plug: material('#232326', 0, 0.4),
  gpu: material('#7f9d4a', 0.2, 0.4),
  cpu: material('#5f86b8', 0.2, 0.4),
  sw: material('#4fa79a', 0.2, 0.4),
}

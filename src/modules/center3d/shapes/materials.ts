import { material } from '../../rack3d/parts/materials'

/** What looks different by day and with the lights on. */
export const LOOKS = {
  light: {
    grass: material('#a3b68c', 0, 0.95),
    lawn: material('#8fab74', 0, 0.95),
    yard: material('#c9ccca', 0, 0.85),
    joint: material('#b3b7b5', 0, 0.9),
    road: material('#9da3a5', 0, 0.9),
    line: material('#f4f4f0', 0, 0.7),
    path: material('#dcdcd6', 0, 0.85),
    edge: material('#8b938c', 0, 0.9),
    leaf: material('#6f9159', 0, 0.9),
    leaf2: material('#84a366', 0, 0.9),
    trunk: material('#7d6a55', 0, 0.9),
    roof: material('#dfe1df', 0, 0.75),
    parapet: material('#aeb5b9', 0.2, 0.6),
    cap: material('#8f979d', 0, 0.7),
    inside: material('#d3d6d6', 0, 0.8),
    floor: material('#b4b9bb', 0, 0.45),
    partition: material('#c4c9cb', 0, 0.75),
    water: material('#4d7488', 0.1, 0.08),
    bank: material('#aeb1a6', 0, 0.9),
  },
  dark: {
    grass: material('#20261b', 0, 0.95),
    lawn: material('#262e1f', 0, 0.95),
    yard: material('#33312c', 0, 0.85),
    joint: material('#282722', 0, 0.9),
    road: material('#252420', 0, 0.9),
    line: material('#8b8676', 0, 0.7),
    path: material('#3d3a33', 0, 0.85),
    edge: material('#191916', 0, 0.9),
    leaf: material('#2c3a24', 0, 0.9),
    leaf2: material('#35442a', 0, 0.9),
    trunk: material('#3a322a', 0, 0.9),
    roof: material('#45423b', 0, 0.75),
    parapet: material('#5a564c', 0.2, 0.6),
    cap: material('#6b675d', 0, 0.7),
    inside: material('#3b3934', 0, 0.8),
    floor: material('#2b2a26', 0, 0.45),
    partition: material('#45423b', 0, 0.75),
    water: material('#16262e', 0.1, 0.08),
    bank: material('#2e2c27', 0, 0.9),
  },
}
export type Shade = keyof typeof LOOKS
export type LookSet = (typeof LOOKS)['light']

/** The machines, which look the same in both themes. */
export const GEAR = {
  white: material('#d3d7d9', 0.05, 0.45),
  gray: material('#9ca3a8', 0.3, 0.5),
  steel: material('#a8aeb3', 0.9, 0.42),
  dark: material('#33373b', 0.2, 0.5),
  black: material('#1d1f21', 0.1, 0.5),
  tank: material('#8f9a94', 0.25, 0.45),
  porcelain: material('#7a4a36', 0, 0.35),
  copper: material('#c07f4d', 1, 0.3),
  supply: material('#3b82c4', 0.1, 0.32),
  back: material('#c9504a', 0.1, 0.32),
  yellow: material('#d9b430', 0, 0.5),
  tray: material('#a4a9ad', 0.9, 0.42),
  fiber: material('#b8902f', 0, 0.55),
  lamp: material('#ffe3b0', 0, 0.5, 0.9),
}
export const CARS = ['#c9ced1', '#2e3236', '#8a9096', '#7c2f2b', '#31506b', '#dfe2e3', '#4b5b4c'].map((hex) =>
  material(hex, 0.4, 0.3),
)

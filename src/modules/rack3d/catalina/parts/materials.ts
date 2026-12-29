import { MAT, material } from '../../parts/materials'

/** Colors that only Meta's racks have. */
export const CAT = {
  /** Green marks everything a technician may pull or press. */
  touch: material('#8bc53f', 0, 0.4),
  front: material('#a4a8ad', 1, 0.4),
  silver: material('#c3c7cb', 1, 0.34),
  post: material('#1c1d20', 0.3, 0.42),
  fiber: material('#efb41d', 0, 0.45),
  strap: MAT.rubber,
  cable: material('#26272b', 0, 0.5),
  sleeve: material('#d9dbdd', 0, 0.45),
  bluePull: material('#3f86d8', 0, 0.4),
  orangePull: material('#ee7b2b', 0, 0.4),
  darkRed: material('#a02a72', 0, 0.4),
  redCable: material('#a8322b', 0, 0.45),
  coldHose: material('#2d5fb5', 0, 0.42),
  hotHose: material('#b1382f', 0, 0.42),
}

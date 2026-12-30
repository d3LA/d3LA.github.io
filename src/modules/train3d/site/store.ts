// The building beside ours. It keeps the text and the saved states, and ordinary servers prepare the text here.
// Meta says that both stand in the same region as the GPUs. That they fill this building is our own choice.
import type { Geometry } from '../../rack3d/geometry'
import type { Art } from '../../rack3d/parts/helpers'
import { COLUMNS, ROWS, columnX, isTurned, rowZ } from './layout'
import { plainRack } from './gear'

/** One hall with the same rows as ours, but other machines. Each column is a part of its own. */
export function plainHall(g: Geometry, front: Art[string], name: string) {
  for (let column = 0; column < COLUMNS; column += 1) {
    g.part(`${name} ${column + 1}`, () => {
      for (let row = 0; row < ROWS; row += 1) {
        for (let rack = 0; rack < 8; rack += 1) plainRack(g, columnX(column) + (rack - 3.5) * 6, rowZ(row), isTurned(row) ? -1 : 1, front)
      }
    })
  }
}

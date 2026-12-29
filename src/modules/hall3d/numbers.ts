// The hall in numbers, worked out from the sourced ones. Heat equals power: every watt a rack draws
// becomes heat that the liquid or the air has to carry away.
import { CDUS, FAN_WALLS, GPU_RACKS } from './layout'

export const GPU_RACK_KW = 132
export const SUPPORT_RACK_KW = 22
export const SUPPORT_RACKS = 48
/** The part of a GPU rack's heat that goes into the liquid. */
export const LIQUID_SHARE = 0.87
const SHELF_KW = 33
const ROW_VOLTS = 400
/** Water, in kilojoules for each liter and degree. */
const WATER = 4.14
/** The coolant leaves a rack 10 °C warmer than it came. */
const RISE = 10

/** Every value at a load from 0 to 1. The racks all work equally hard. */
export function hallAt(load: number) {
  const gpuRack = GPU_RACK_KW * load
  const supportRack = SUPPORT_RACK_KW * load
  const it = GPU_RACKS * gpuRack + SUPPORT_RACKS * supportRack
  const liquidPerRack = gpuRack * LIQUID_SHARE
  const liquid = liquidPerRack * GPU_RACKS
  const air = it - liquid
  const row = 8 * gpuRack + 8 * supportRack
  return {
    gpuRack,
    it,
    liquid,
    air,
    liquidPerRack,
    /** Liters a minute through one GPU rack. */
    flowPerRack: (liquidPerRack / (WATER * RISE)) * 60,
    coolantUnit: liquid / CDUS,
    coolantUnitAlone: liquid / CDUS * 1.5,
    fanWall: air / FAN_WALLS,
    fanWallLess: air / (FAN_WALLS - 1),
    powertrain: it / 4,
    powertrainLess: it / 3,
    /** Amps in each of the four busways of a row, then with one of them gone. */
    busway: amps(row / 4),
    buswayLess: amps(row / 3),
  }
}

const amps = (kilowatts: number) => (kilowatts * 1000) / (Math.sqrt(3) * ROW_VOLTS)

export const shelvesWithoutOneBusway = 6
export const shelfPowerLeft = shelvesWithoutOneBusway * SHELF_KW

/** 1,234 and not 1234. */
export const whole = (value: number) => Math.round(value).toLocaleString('en-US')
export const toNearest = (value: number, step: number) => whole(Math.round(value / step) * step)

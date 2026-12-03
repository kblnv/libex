import type { Slot } from './workouts.contract'

export function plannedSeconds(slots: readonly Slot[]): number | undefined {
  const timed = slots.some((slot) => slot.seconds !== undefined || slot.restSeconds !== undefined)
  if (!timed) return undefined
  return slots.reduce(
    (sum, slot) => sum + slot.sets * ((slot.seconds ?? 0) + (slot.restSeconds ?? 0)),
    0,
  )
}

export function remainingSeconds(
  slots: readonly Slot[],
  done: ReadonlySet<number>,
): number | undefined {
  const left = slots.filter((_, i) => !done.has(i))
  if (left.length === 0) return undefined
  return plannedSeconds(left)
}

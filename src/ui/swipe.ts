
const TAB_PATHS = ['/', '/workouts', '/exercises', '/settings']

const MIN_DISTANCE = 60 // px — короче это тап, не жест
const MAX_DURATION = 600 // ms — долгое держание с движением не листает

export function swipeTarget(path: string, dx: number, dy: number, dt: number): string | null {
  if (dt > MAX_DURATION) return null
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return null
  const index = TAB_PATHS.indexOf(path)
  if (index < 0) return null
  return TAB_PATHS[dx < 0 ? index + 1 : index - 1] ?? null
}

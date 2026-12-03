
export function normalizeLink(link: string): string {
  const trimmed = link.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

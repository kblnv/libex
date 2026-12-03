export function scaledSize(w: number, h: number, maxSide = 1600): { width: number; height: number } {
  const longest = Math.max(w, h)
  if (longest <= maxSide) return { width: w, height: h }
  const k = maxSide / longest
  return { width: Math.floor(w * k), height: Math.floor(h * k) }
}

export async function compressImage(file: Blob, maxSide = 1600, quality = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const { width, height } = scaledSize(bitmap.width, bitmap.height, maxSide)
    if (width === bitmap.width && height === bitmap.height && file.type === 'image/jpeg') {
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2d context unavailable')
    ctx.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) throw new Error('canvas.toBlob returned null')
    return blob
  } finally {
    bitmap.close()
  }
}

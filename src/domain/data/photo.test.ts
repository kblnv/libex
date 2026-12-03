import { describe, expect, it } from 'vitest'

import { scaledSize } from './photo'

describe('scaledSize', () => {
  it('downscales a wide frame to maxSide preserving aspect ratio', () => {
    expect(scaledSize(3200, 1600, 1600)).toEqual({ width: 1600, height: 800 })
  })

  it('leaves a portrait frame unchanged when the long side equals maxSide', () => {
    expect(scaledSize(800, 1600, 1600)).toEqual({ width: 800, height: 1600 })
  })

  it('leaves a frame smaller than maxSide untouched', () => {
    expect(scaledSize(400, 200, 1600)).toEqual({ width: 400, height: 200 })
  })

  it('leaves a frame whose side already equals maxSide untouched (no upscale)', () => {
    expect(scaledSize(1600, 1000, 1600)).toEqual({ width: 1600, height: 1000 })
  })
})

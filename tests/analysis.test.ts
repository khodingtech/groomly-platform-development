import { describe, expect, it } from 'vitest'
import { classifyFaceShape } from '@/lib/vision/analyze'

describe('face-shape geometry labels', () => {
  it('labels a low width-to-length ratio as long', () => {
    expect(classifyFaceShape(0.64, 0.82)).toBe('Long')
  })

  it('uses both face and jaw ratios for broad shapes', () => {
    expect(classifyFaceShape(0.86, 0.91)).toBe('Round')
    expect(classifyFaceShape(0.78, 0.93)).toBe('Square')
  })

  it('keeps less certain geometries in broad estimate categories', () => {
    expect(classifyFaceShape(0.72, 0.8)).toBe('Oval')
    expect(classifyFaceShape(0.79, 0.8)).toBe('Diamond / oval')
  })
})

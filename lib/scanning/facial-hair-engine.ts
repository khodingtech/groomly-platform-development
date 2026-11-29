import type { FacialHairAppearanceProxy, Landmark3D } from './types'

function inPolygon(x: number, y: number, polygon: Array<[number, number]>) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi) inside = !inside
  }
  return inside
}

function regionTextureProxy(data: Uint8ClampedArray, width: number, height: number, polygon: Array<[number, number]>, reference: number) {
  if (polygon.length < 3) return 0
  const xs = polygon.map(([x]) => x)
  const ys = polygon.map(([, y]) => y)
  const left = Math.max(2, Math.floor(Math.min(...xs) * width))
  const right = Math.min(width - 2, Math.ceil(Math.max(...xs) * width))
  const top = Math.max(2, Math.floor(Math.min(...ys) * height))
  const bottom = Math.min(height - 2, Math.ceil(Math.max(...ys) * height))
  let samples = 0
  let darkTextured = 0
  for (let y = top; y < bottom; y += 4) {
    for (let x = left; x < right; x += 4) {
      if (!inPolygon((x + 0.5) / width, (y + 0.5) / height, polygon)) continue
      const index = (y * width + x) * 4
      const luminance = data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114
      const rightIndex = index + 4
      const belowIndex = index + width * 4
      const neighbor = (data[rightIndex] * 0.299 + data[rightIndex + 1] * 0.587 + data[rightIndex + 2] * 0.114 + data[belowIndex] * 0.299 + data[belowIndex + 1] * 0.587 + data[belowIndex + 2] * 0.114) / 2
      if (luminance < reference * 0.78 && Math.abs(luminance - neighbor) > 4) darkTextured++
      samples++
    }
  }
  return samples ? Math.round(Math.max(0, Math.min(100, (darkTextured / samples) * 260))) : 0
}

function sampleLandmarkLuminance(image: ImageData, landmark: Landmark3D) {
  const x = Math.max(0, Math.min(image.width - 1, Math.floor(landmark.x * image.width)))
  const y = Math.max(0, Math.min(image.height - 1, Math.floor(landmark.y * image.height)))
  let total = 0
  let count = 0
  for (let offsetY = -2; offsetY <= 2; offsetY++) for (let offsetX = -2; offsetX <= 2; offsetX++) {
    const px = Math.max(0, Math.min(image.width - 1, x + offsetX))
    const py = Math.max(0, Math.min(image.height - 1, y + offsetY))
    const index = (py * image.width + px) * 4
    total += image.data[index] * 0.299 + image.data[index + 1] * 0.587 + image.data[index + 2] * 0.114
    count++
  }
  return total / count
}

export function estimateFacialHairAppearanceProxy(image: ImageData, landmarks: Landmark3D[]): FacialHairAppearanceProxy {
  const point = (index: number) => landmarks[index]
  const cheekReference = (sampleLandmarkLuminance(image, point(123)) + sampleLandmarkLuminance(image, point(352))) / 2
  const polygon = (indices: number[]) => indices.map((index) => [point(index).x, point(index).y] as [number, number])
  const leftCheek = [234, 132, 61, 172]
  const rightCheek = [454, 323, 291, 397]
  const chin = [149, 176, 152, 377, 378, 400]
  const lowerFace = [234, 132, 93, 61, 13, 291, 323, 454, 397, 152, 172]
  const moustache = [61, 0, 291, 13, 14]
  return {
    lowerFace: regionTextureProxy(image.data, image.width, image.height, polygon(lowerFace), cheekReference),
    leftCheek: regionTextureProxy(image.data, image.width, image.height, polygon(leftCheek), cheekReference),
    rightCheek: regionTextureProxy(image.data, image.width, image.height, polygon(rightCheek), cheekReference),
    chin: regionTextureProxy(image.data, image.width, image.height, polygon(chin), cheekReference),
    moustache: regionTextureProxy(image.data, image.width, image.height, polygon(moustache), cheekReference),
    label: 'unvalidated-image-texture-proxy',
  }
}

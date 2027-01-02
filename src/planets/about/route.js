export const startZ = 3.996
export const stride = 8
export const stops = 4

export function ease(t, start, end) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

// A winding strip of level regolith. The first bend starts tangent to the ramp.
export function pathX(z) {
  const s = (z - startZ) / stride
  return -3.1 * Math.cos(Math.PI * s) * ease(s, 0, 1)
}

export function heading(z) {
  return Math.atan2(pathX(z + .08) - pathX(z - .08), .16)
}

export const sites = Array.from({ length: stops }, (_, i) => {
  const z = startZ + stride * (i + 1)
  const side = i % 2 ? -1 : 1
  return { x: pathX(z) + side * 2.65, z: z + 2.85, side }
})

// Integrate arc length once so the tyres roll at the correct speed in bends.
const lengths = [0]
for (let i = 1; i <= stops * 100; i++) {
  const z = startZ + stride * i / 100
  lengths.push(lengths[i - 1] + Math.hypot(stride / 100, pathX(z) - pathX(z - stride / 100)))
}

export function travel(progress) {
  const index = Math.floor(progress)
  const u = progress - index
  // Reserve a scroll interval on both sides of each stop for reading.
  const t = ease(u, index ? .14 : 0, .86)
  const distance = lengths[index * 100] + ((lengths[(index + 1) * 100] ?? lengths[index * 100]) - lengths[index * 100]) * t
  let low = index * 100
  let high = Math.min(low + 100, lengths.length - 1)
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (lengths[mid] < distance) low = mid
    else high = mid
  }
  const fraction = low === high ? 0 : (distance - lengths[low]) / (lengths[high] - lengths[low])
  const z = startZ + stride * (low + fraction) / 100
  return { x: pathX(z), z, distance, yaw: heading(z) }
}

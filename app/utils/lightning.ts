export type Point = [number, number]

export function bolt(from: Point, to: Point, roughness = 0.22, iterations = 6): Point[] {
  let points: Point[] = [from, to]
  let scale = roughness
  for (let i = 0; i < iterations; i++) {
    const next: Point[] = [points[0]!]
    for (let k = 1; k < points.length; k++) {
      const [ax, ay] = points[k - 1]!
      const [bx, by] = points[k]!
      const len = Math.hypot(bx - ax, by - ay)
      const offset = (Math.random() - 0.5) * len * scale * 2
      next.push([(ax + bx) / 2 - ((by - ay) / len) * offset, (ay + by) / 2 + ((bx - ax) / len) * offset], [bx, by])
    }
    points = next
    scale *= 0.62
  }
  return points
}

export function branches(main: Point[], count: number, reach: number): Point[][] {
  return Array.from({ length: count }, () => {
    const start = main[Math.floor(main.length * (0.15 + Math.random() * 0.5))]!
    const dir = Math.random() < 0.5 ? -1 : 1
    const end: Point = [start[0] + dir * reach * (0.3 + Math.random() * 0.5), start[1] + reach * (0.4 + Math.random() * 0.6)]
    return bolt(start, end, 0.3, 4)
  })
}

export const toPath = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')

import { require_value } from "./validation.js"
import type { Cell } from "./projection.js"

export interface HistogramFrame {
  readonly kind: "histogram"
  readonly title: string
  readonly field: string
  readonly bins: readonly { readonly low: number; readonly high: number; readonly count: number }[]
  readonly total: number
}
export interface ScatterFrame {
  readonly kind: "scatter"
  readonly title: string
  readonly x: string
  readonly y: string
  readonly bounds: readonly [number, number, number, number]
  readonly points: readonly { readonly x: number; readonly y: number; readonly label: Cell }[]
  readonly total: number
}
export interface StackedFrame {
  readonly kind: "stacked"
  readonly title: string
  readonly series: readonly string[]
  readonly buckets: readonly { readonly label: Cell; readonly parts: readonly number[]; readonly sum: number }[]
  readonly peak: number
  readonly total: number
}
function extent(values: readonly number[]): [number, number] {
  if (values.length === 0) return [0, 0]
  let low = values[0]!, high = low
  for (const n of values) { low = Math.min(low, n); high = Math.max(high, n) }
  return [low, high]
}
export function histogramFrame(title: string, field: string, values: readonly number[], requested: number): HistogramFrame {
  const [low, high] = extent(values)
  const count = values.length === 0 ? 0 : low === high ? 1 : requested
  const bins = Array.from({length:count}, (_, i) => ({
    low:low + (high - low) * (i / count), high:i + 1 === count ? high : low + (high - low) * ((i+1)/count), count:0,
  }))
  for (const n of values) {
    // Compare against the actual displayed edges, including when division rounded an edge down.
    let left = 0, right = count - 1
    while (left < right) {
      const middle = (left + right) >>> 1
      if (n < bins[middle]!.high) right = middle
      else left = middle + 1
    }
    bins[left]!.count++
  }
  return {kind:"histogram", title, field, bins:Object.freeze(bins.map(b => Object.freeze(b))), total:values.length}
}
export function scatterFrame(title: string, x: string, y: string, xs: readonly number[], ys: readonly number[], labels: readonly Cell[], budget: number): ScatterFrame {
  const count = Math.min(budget, xs.length)
  const points = Array.from({length:count}, (_, i) => {
    const index = count === 1 ? 0 : Math.round(i * (xs.length - 1) / (count - 1))
    return Object.freeze({x:xs[index]!, y:ys[index]!, label:labels[index]!})
  })
  const [left,right] = extent(xs), [bottom,top] = extent(ys)
  return {kind:"scatter", title, x, y, points:Object.freeze(points), total:xs.length, bounds:Object.freeze([left,right,bottom,top])}
}
export function stackedFrame(title: string, series: readonly string[], labels: readonly Cell[], columns: readonly (readonly number[])[], limit: number): StackedFrame {
  let peak = 0
  const start = Math.max(0, labels.length - limit)
  const buckets = []
  for (let i = start; i < labels.length; i++) {
    let sum = 0
    const parts = columns.map(column => {
      const value = column[i]!
      require_value(value >= 0, "stacked columns require nonnegative visible values")
      sum += value
      return value
    })
    buckets.push(Object.freeze({label:labels[i]!, parts:Object.freeze(parts), sum}))
    peak = Math.max(peak, sum)
  }
  return {kind:"stacked", title, series, buckets:Object.freeze(buckets), peak, total:labels.length}
}

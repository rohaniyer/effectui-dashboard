import { assert_checked, limits, require_value, type CheckedSpec } from "./definition.js"
import { prepareDashboard, type Snapshot, type ProjectionOptions } from "./projection.js"

type WindowInput = readonly unknown[] | (() => readonly unknown[])
type Cancel = () => void
function nextFrame(flush: () => void): Cancel {
  if (typeof requestAnimationFrame === "function") {
    const id = requestAnimationFrame(flush)
    return () => cancelAnimationFrame(id)
  }
  const id = setTimeout(flush, 0)
  return () => clearTimeout(id)
}

// Accept complete result windows. Retain at most one pending window between paints.
export function createDashboardFeed(options: { publish: (snapshot: Snapshot) => void; onError: (error: unknown) => void }) {
  let pending: { spec: CheckedSpec; rows: WindowInput; projection: ProjectionOptions } | undefined
  let cancel: Cancel | undefined
  let closed = false
  let last: Snapshot | undefined
  function flush() {
    cancel?.()
    cancel = undefined
    const next = pending
    pending = undefined
    if (closed || !next) return
    try {
      const frame = prepareDashboard(next.spec, typeof next.rows === "function" ? next.rows() : next.rows, next.projection)
      options.publish(frame)
      last = frame
    } catch (error) { options.onError(error) }
  }
  return {
    get snapshot() { return last },
    push(spec: CheckedSpec, rows: WindowInput, projection: ProjectionOptions = {}) {
      require_value(!closed, "feed is closed")
      assert_checked(spec)
      require_value(typeof rows === "function" || (Array.isArray(rows) && rows.length <= limits.rows), "invalid feed window")
      pending = { spec, rows, projection }
      cancel ??= nextFrame(flush)
    },
    flush,
    close() { closed = true; cancel?.(); cancel = undefined; pending = undefined },
  }
}

// The next request starts after the prior result settles. Closing suppresses late results.
export function pollDashboard<T>(options: {
  intervalMs: number
  load: (signal: AbortSignal) => Promise<T>
  receive: (value: T) => void
  onError: (error: unknown) => void
}): Cancel {
  require_value(Number.isInteger(options.intervalMs) && options.intervalMs >= 16 && options.intervalMs <= 86_400_000, "invalid polling interval")
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  async function poll() {
    try {
      const value = await options.load(controller.signal)
      if (!controller.signal.aborted) options.receive(value)
    } catch (error) {
      if (!controller.signal.aborted) options.onError(error)
    } finally {
      if (!controller.signal.aborted) timer = setTimeout(poll, options.intervalMs)
    }
  }
  void poll()
  return () => { controller.abort(); clearTimeout(timer) }
}

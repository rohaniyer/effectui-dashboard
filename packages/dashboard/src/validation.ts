export class DashboardError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "DashboardError"
  }
}
export function require_value(condition: unknown, message: string): asserts condition {
  if (!condition) throw new DashboardError(message)
}

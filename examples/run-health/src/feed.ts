// Shared by the demo HTTP endpoint and its offline simulator.
export interface Readings { readonly Basecamp: number; readonly Saddle: number; readonly Lookout: number }
export const initialReadings: Readings = Object.freeze({ Basecamp:0, Saddle:0, Lookout:0 })
export function simulatedReadings(tick: number): Readings {
  return { Basecamp:2*tick, Saddle:tick, Lookout:Math.floor(tick/2) }
}
export function readPacket(input: unknown): Readings {
  const value = input as Record<string, unknown> | null
  function count(name: string) {
    const n = value?.[name]
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 1_000_000) throw new Error("Invalid station reading")
    return n
  }
  return { Basecamp:count("Basecamp"), Saddle:count("Saddle"), Lookout:count("Lookout") }
}
export type SurveySource = (signal: AbortSignal) => Promise<Readings>
export const httpReadings: SurveySource = async signal => {
  const response = await fetch(new URL("./api/readings", document.baseURI), { signal, cache:"no-store" })
  if (!response.ok) throw new Error("Station source returned " + response.status)
  return readPacket(await response.json())
}
export function localReadings(): SurveySource {
  let tick = 0
  return async () => simulatedReadings(++tick)
}

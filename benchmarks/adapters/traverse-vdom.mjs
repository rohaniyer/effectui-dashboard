import { attachInspection, traverseView } from "./traverse-model.mjs"

export function mountTraverse(host, h, render, unmount) {
  let frame
  let inspected = null
  const commit = () => render(traverseView(h, frame, inspected))
  const detach = attachInspection(host, () => frame, next => {
    if (inspected?.panel === next?.panel && inspected?.index === next?.index) return
    inspected = next
    commit()
  })
  return {
    write(next) { frame = next; commit() },
    close() { detach(); unmount() },
  }
}

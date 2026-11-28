import { createElement as h } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import GridLayout from "react-grid-layout"
import { mountTraverse } from "../adapters/traverse-vdom.mjs"
import * as react from "../adapters/traverse-react.mjs"
import { traverseBenchmark } from "../traverse.mjs"

const grid = {mount(host) {
  const root=createRoot(host)
  let layout
  return mountTraverse(host,h,view=>{
    const [heading,panels]=view.props.children
    layout ??= panels.map((p,i)=>({i:p.key,x:i%3,y:Math.floor(i/3),w:1,h:1}))
    flushSync(()=>root.render(h("div",null,heading,h(GridLayout,{className:"traverse-panels",layout,
      width:1200,cols:3,rowHeight:320,isDraggable:false,isResizable:false},panels))))
  },()=>root.unmount())
}}
window.measure = order => traverseBenchmark(Object.fromEntries(order.map(k=>[k,k==="grid"?grid:react])),()=>{})

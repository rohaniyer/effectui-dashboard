import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"
import YAML from "yaml"
import { readDashboard, prepareDashboard } from "effect-ui-dashboard"
import { bindings, openui_program } from "../openui-program.mjs"
import { scenarios } from "./fixtures.mjs"

const kinds = Object.fromEntries(Object.keys(bindings).map(name => [name, name.toLowerCase()]))
const names = Object.fromEntries(Object.entries(kinds).map(([name,kind]) => [kind,name]))
function from_nodes(board, nodes) {
  return { ...board, panels:nodes.map(n => ({kind:kinds[n.type], ...n.props})) }
}
function from_graph(graph) {
  const root = graph.elements[graph.root]
  return from_nodes(root.props, root.children.map(id => graph.elements[id]))
}
// Decode the literal-only expressions emitted by our fixture writer. String literals stay intact.
function from_openui(source) {
  assert.ok(source.startsWith("root = "))
  const tree = JSON.parse(source.slice(7).replace(/"(?:\\.|[^"\\])*"|\b(Board|Metric|Line|Table|Bar|Donut|Heatmap|Custom|Histogram|Scatter|Stacked)\(|\)/g,
    (token,name) => name ? '["' + name + '",' : token === ")" ? "]" : token))
  const [type,version,title,source_name,fields,panels,theme] = tree
  assert.equal(type,"Board")
  const nodes = panels.map(([type,...args]) => {
    const keys = bindings[type]
    assert.ok(keys)
    assert.ok(args.length === keys.length || args.length === keys.length + 1)
    const props = Object.fromEntries(keys.map((key,i) => [key,args[i]]))
    if (args.length > keys.length) props.theme = args.at(-1)
    return { type, props }
  })
  return from_nodes({version,title,source:source_name,fields,...(theme && {theme})}, nodes)
}
function from_patch(source) {
  const graph = { root:"", elements:{} }
  for (const line of source.split("\n")) {
    const {op,path,value} = JSON.parse(line)
    assert.equal(op,"add")
    if (path === "/root") graph.root = value
    else { assert.match(path,/^\/elements\/[a-z0-9-]+$/); graph.elements[path.slice(10)] = value }
  }
  return from_graph(graph)
}
function encode(spec) {
  const { panels, ...board } = spec
  const nodes = panels.map(({kind,...props}) => ({type:names[kind],props,children:[]}))
  const children = nodes.map((n,i) => n.type.toLowerCase() + "-" + (i+1))
  const elements = Object.fromEntries(nodes.map((n,i) => [children[i],n]))
  elements.board = {type:"Board", props:board, children}
  const graph = {root:"board",elements}
  const ast = {component:{component:"Board", props:{...board,panels:nodes.map(n => ({component:n.type,props:n.props}))}},error:null}
  const ops = [{op:"add",path:"/root",value:graph.root}, ...Object.entries(elements).map(([id,value]) =>
    ({op:"add",path:"/elements/"+id,value}))]
  return {
    dashboard_json:JSON.stringify(spec), openui_lang:openui_program(spec), graph_yaml:YAML.stringify(graph,{indent:2}),
    patch_jsonl:ops.map(op=>JSON.stringify(op)).join("\n"), component_json:JSON.stringify(ast),
  }
}
const samples = {}
for (const [name,fixture] of Object.entries(await scenarios())) {
  const checked = readDashboard(JSON.stringify(fixture))
  const spec = JSON.parse(JSON.stringify(checked))
  const wire = encode(spec)
  const ast = JSON.parse(wire.component_json).component
  const {panels, ...board} = ast.props
  const reconstructions = [JSON.parse(wire.dashboard_json),from_openui(wire.openui_lang),from_graph(YAML.parse(wire.graph_yaml)),
    from_patch(wire.patch_jsonl),from_nodes(board,panels.map(n=>({type:n.component,props:n.props})))]
  const rows = Array.from({length:31},(_,i)=>Object.fromEntries(Object.entries(spec.fields).map(
    ([key,kind],j)=>[key,kind==="number" ? (i+1)*(j+1) : "Sample " + i])))
  const expected = prepareDashboard(checked,rows)
  for (const copy of reconstructions) {
    assert.deepEqual(copy,spec)
    assert.deepEqual(prepareDashboard(readDashboard(JSON.stringify(copy)),rows),expected)
  }
  samples[name] = {panels:spec.panels.length,formats:wire}
}
await writeFile(new URL("./samples.json",import.meta.url),JSON.stringify(samples,null,2)+"\n")
console.log(Object.keys(samples).length + " dashboards × 5 equivalent representations")

# Mount a dashboard in Effect UI

Register the DOM element once at browser startup. Import the stylesheet alongside the host page's styles.

```ts
import { registerDashboardElement } from "effect-ui-dashboard/element"
import "effect-ui-dashboard/style.css"

registerDashboardElement()
```

## Bind the query

In Traverse, the component model owns the station and period. The page declares one `Query.Service` with those two arguments and a schema for its row array. Both the map and toolbar send typed messages that update the model. Every panel sees the same query result. Replace the service layer with your own data loader to connect a backend. The dashboard's `source` identifies that binding in saved definitions. The application decides which service is available for that name.

## Render a successful result

```ts
import { DashboardError, prepareDashboard } from "effect-ui-dashboard"
import { DashboardView } from "effect-ui-dashboard/effect-ui"

// Inside the component view's AsyncResult.match handlers
onSuccess: ({ value, waiting }) => {
  try {
    return h.div.attr("aria-busy", String(waiting)).children(
      DashboardView(h, prepareDashboard(dashboard, value)),
    )
  } catch (error) {
    if (!(error instanceof DashboardError)) throw error
    return h.p.attr("role", "alert").children(error.message)
  }
}
```

Provide loading and query-failure views in the same match. The adapter passes the snapshot through a custom-element property. The host handles query cancellation, loading and updates. The element updates its DOM when a new snapshot arrives. Pointer and keyboard inspection run locally and do not issue queries.

A server-rendered page can emit the element shell. Its chart and table populate once the browser registers the element and receives a locally prepared snapshot. For another browser host, call `registerDashboardElement()`, append an `effect-ui-dashboard` element and assign its `snapshot` property.

[Complete Effect UI page](../examples/run-health/src/main.ts) · [Standalone host](../examples/run-health/src/preview.ts)

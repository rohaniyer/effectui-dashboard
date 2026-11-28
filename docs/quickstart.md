# Quickstart

## Open the standalone demo

Double-click `examples/run-health/preview.html` in a checkout or open the release asset `traverse-demo.html`. Both contain the same working dashboard. On macOS, run this from the repository root.

```sh
open examples/run-health/preview.html
```

Select a point on the map or use the station menu. Inspect the line with a mouse, a tap, or the keyboard. Home and End jump to the first and last displayed readings. Escape dismisses the tooltip. The ledger contains the exact values for the selected period. Click **Charts** to explore station totals, sample composition and daily distances. Scroll down to inspect the histogram, scatter plot and stacked material totals. Switch between the four themes with the toolbar. Use the replay arrow to see each chart’s entrance again, then open **Style guide & JSON** to inspect the colors and local override.

## Run it through Effect UI

Install Node 22 or later and pnpm 10.26.0. The initial installation needs access to npm and pkg.pr.new.

```sh
pnpm install
pnpm dev
```

Vite prints the local URL. Edit the panel definition and example rows in [data.ts](../examples/run-health/src/data.ts). Edit the query and messages in [main.ts](../examples/run-health/src/main.ts). To rebuild the offline file, run `pnpm demo:build`.

## Install in your application

In the same pnpm workspace, add `effect-ui-dashboard` with version `workspace:*`. In a separate project, place the tarball in the project and run the following command using its actual path.

```sh
pnpm add ./effect-ui-dashboard-0.1.0.tgz effect@4.1.6 '@effect/ui@https://pkg.pr.new/Effect-TS/ui/@effect/ui@c45c09b'
```

The package declares Effect and Effect UI as peer dependencies so it can share the host application's runtime. The example pins the snapshot because upstream APIs can change. React and the other comparison libraries belong to the benchmark workspace. [Upstream snapshot installation](https://github.com/Effect-TS/ui#snapshots)

[Author a dashboard](authoring.md) · [Mount it on an Effect UI page](effect-ui.md)

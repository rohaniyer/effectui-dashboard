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

Copy the prepared `release/v0.1.0/effect-ui-dashboard-0.1.0.tgz` into your application's package directory. From that directory, with Node 22+ and pnpm 10.26.0, run:

```sh
pnpm add --save-exact ./effect-ui-dashboard-0.1.0.tgz effect@4.1.6 '@effect/ui@https://pkg.pr.new/Effect-TS/ui/@effect/ui@c45c09b'
```

The tarball supplies the dashboard. npm supplies the Effect runtime, and pkg.pr.new supplies the separate Effect UI host at upstream commit `c45c09b`. Keep the tarball at this relative path and retain the consumer lockfile for repeat installs.

To build the tarball from a candidate checkout, run `pnpm install --frozen-lockfile` and `pnpm release:prepare` at its root. If a future GitHub release attaches the same versioned tarball, download that asset and use the same install command. [Release and checksum guide](releasing.md)

Within this repository's pnpm workspace, use `workspace:*` for the dashboard. React and the other comparison libraries belong to the benchmark workspace. [Upstream snapshot installation](https://github.com/Effect-TS/ui#snapshots)

[Author a dashboard](authoring.md) · [Mount it on an Effect UI page](effect-ui.md)

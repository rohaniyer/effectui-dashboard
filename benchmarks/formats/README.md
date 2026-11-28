# Benchmarking layout formats

Seven fixtures span one KPI, a station ledger, a trend, a three-panel dashboard, the 12-panel Traverse example, a production shift and the twelve-panel limit. Each layout is encoded five ways. [Token counts](RESULTS.md) · [Exact payloads](samples.json) · [Bytes and timing estimates](results.json)

| Format | Representation |
| --- | --- |
| Dashboard JSON | Compact JSON accepted directly by `readDashboard`. |
| OpenUI Lang | A Board with positional widget calls, with optional theme arguments. The three-panel runtime comparison registers Metric, Line and Table. |
| Graph YAML | A root identifier and a map of referenced component nodes. |
| Patch JSONL | A json-render-style sequence of add operations building the graph. |
| Component JSON | A C1-style nested component and props tree. |

## Method

The generator decodes each fixture into the same v1 definition, compares it with the source, then compares the prepared snapshots using 31 representative rows. The OpenUI fixture reader supports the emitted literal-only grammar. Graph, patch and component fixtures model the wire formats. Validation against each vendor SDK is outside this suite.

We count the exact UTF-8 payload with tiktoken's `o200k_base` encoder, record its raw and gzip level-9 byte lengths, and divide tokens by 60 to estimate output-generation seconds. The corpus hash identifies the measured strings. The serialized theme and panel overrides are included. Data rows, prompts, external stylesheets, component implementations and interaction code are excluded. The Traverse fixture is read from the actual demo's exported dashboard definition.

OpenUI's published language benchmark generated seven general-purpose screens. This suite borrows its token-count and fixed-throughput method, with developer-authored dashboards and no model calls. A change in token count has no effect on how quickly the code-authored demo opens. [Upstream benchmark](https://github.com/thesysdev/openui/tree/main/benchmarks) · [OpenUI's token benchmark](https://www.openui.com/docs/openui-lang/benchmarks) · [Our rendering benchmark](../REPORT.md)

## Reproduce

From the repository root with the workspace installed, activate a Python environment that contains the pinned tokenizer.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r benchmarks/formats/requirements.txt
pnpm bench:formats
```

The tokenizer fetches its vocabulary on first use. Set `TIKTOKEN_CACHE_DIR` to reuse a populated cache offline. To recount the checked-in samples without a JS install, run `python3 benchmarks/formats/score.py`.

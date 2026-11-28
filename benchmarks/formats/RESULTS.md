# Dashboard definition benchmark

GPT-5 output tokens for equivalent, code-authored layouts. Every row excludes query results and application code.

| Dashboard | Dashboard JSON | OpenUI Lang | Graph YAML | Patch JSONL | Component JSON |
|---|---:|---:|---:|---:|---:|
| single-kpi | 37 | 23 | 78 | 94 | 53 |
| station-ledger | 61 | 44 | 113 | 116 | 77 |
| distance-trend | 47 | 31 | 88 | 104 | 63 |
| run-health | 88 | 57 | 180 | 195 | 110 |
| west-ridge | 398 | 294 | 731 | 737 | 446 |
| production-shift | 119 | 82 | 234 | 252 | 144 |
| twelve-panels | 260 | 163 | 547 | 595 | 309 |
| **Total** | 1010 | 694 | 1971 | 2093 | 1202 |

## Estimated generation time

At 60 output tokens per second, generating the West Ridge layout would take 6.633 s in dashboard JSON and 4.9 s in OpenUI Lang. This arithmetic excludes time to first token and network time. Opening the code-authored demo makes zero model calls.

[Method and reproduction](README.md) · [Per-format byte counts and estimates](results.json) · [Exact samples](samples.json)

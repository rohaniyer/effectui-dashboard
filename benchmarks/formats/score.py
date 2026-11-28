"""Count the exact saved layout payloads. No provider credentials are used."""
import gzip
import hashlib
import json
from pathlib import Path

import tiktoken

root = Path(__file__).resolve().parent
samples = json.loads((root / "samples.json").read_text())
encoding = tiktoken.get_encoding("o200k_base")
speed = 60
formats = list(next(iter(samples.values()))["formats"])
results = {}
for name, sample in samples.items():
    results[name] = {}
    for fmt in formats:
        text = sample["formats"][fmt]
        data = text.encode("utf-8")
        count = len(encoding.encode_ordinary(text))
        results[name][fmt] = dict(tokens=count, utf8_bytes=len(data),
                                  gzip_bytes=len(gzip.compress(data, compresslevel=9, mtime=0)),
                                  estimated_output_seconds=round(count / speed, 3))
totals = {fmt: sum(row[fmt]["tokens"] for row in results.values()) for fmt in formats}
report = dict(encoding=encoding.name, tokens_per_second=speed,
              corpus_sha256=hashlib.sha256((root / "samples.json").read_bytes()).hexdigest(),
              totals=totals, scenarios=results)
(root / "results.json").write_text(json.dumps(report, indent=2) + "\n")
labels = ["Dashboard JSON", "OpenUI Lang", "Graph YAML", "Patch JSONL", "Component JSON"]
lines = ["# Dashboard definition benchmark", "",
         "GPT-5 output tokens for equivalent, code-authored layouts. Every row excludes query results and application code.", "",
         "| Dashboard | " + " | ".join(labels) + " |", "|---|" + "---:|" * len(labels)]
for name, row in results.items():
    lines.append("| " + name + " | " + " | ".join(str(row[f]["tokens"]) for f in formats) + " |")
lines += ["| **Total** | " + " | ".join(str(totals[f]) for f in formats) + " |", "",
          "## Estimated generation time", "",
          "At 60 output tokens per second, generating the West Ridge layout would take "
          + str(results["west-ridge"]["dashboard_json"]["estimated_output_seconds"]) + " s in dashboard JSON and "
          + str(results["west-ridge"]["openui_lang"]["estimated_output_seconds"]) + " s in OpenUI Lang. "
          "This arithmetic excludes time to first token and network time. Opening the code-authored demo makes zero model calls.",
          "", "[Method and reproduction](README.md) · [Per-format byte counts and estimates](results.json) · [Exact samples](samples.json)"]
(root / "RESULTS.md").write_text("\n".join(lines) + "\n")
print("\n".join(lines[:9+len(results)]))

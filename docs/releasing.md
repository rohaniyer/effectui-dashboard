# Prepare a GitHub release

The workspace produces a package tarball, the standalone Traverse demo, release notes and a checksum file. The verification workflow runs on pushes and pull requests and can also be started manually. It has read-only repository permissions.

## Verify a connected checkout

Use Node 22 or later, pnpm 10.26.0 and Python 3.12. The first run needs npm, pkg.pr.new and the tokenizer vocabulary. Install the checked-in dependency versions with `pnpm install --frozen-lockfile`. The workflow uploads the resolved lockfile with its verification artifacts.

```sh
pnpm install
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r benchmarks/formats/requirements.txt
pnpm bench:formats
pnpm release:prepare
pnpm bench
```

Release preparation type-checks the package and demo, checks the negative type examples, runs the core and offline interactions, mounts the real Effect UI demo in jsdom, builds the production site and packs the package. The package step checks that every declared public export is present. The workflow also serves the production site to headless Chrome and exercises hover, keyboard and emulated mobile touch. To run that check on a workstation with Chrome, install `selenium==4.29.0` into the Python environment and run `python3 tests/chart-browser.py` after the demo build. The full timing command requires all five renderers. For a browser run, use `pnpm bench:browser`, open the generated HTML and save its results.

## Verify a consumer install

After `pnpm release:prepare`, copy the generated dashboard tarball into a fresh application directory containing a `package.json`. Run the [consumer install command](quickstart.md#install-in-your-application) there, then run the [README example](../README.md) as an ES module. It prints `123`. The same instructions apply to a downloaded tarball once a maintainer attaches it to a GitHub release.

## Candidate artifacts

Look in `release/v0.1.0/` for the package tarball, demo, notes and `SHA256SUMS`. Run `shasum -a 256 -c SHA256SUMS` in that directory. Open the demo, switch station and period, and inspect the first and last chart points on desktop and touch devices.

Run the packaged smoke with the locked Puppeteer driver and a windowless Chrome for Testing Headless Shell. Set `CHROME_HEADLESS_SHELL` to the shell executable if it is outside Puppeteer’s cache. The test disables networking, selects Saddle and seven days, and compares both chart endpoints to the ledger with mouse and emulated touch.

```sh
node tests/release-browser.cjs
```

Release preparation verifies the [MIT license](../LICENSE) in the packed package and standalone demo. Create a GitHub release from the verified commit, use the included notes, and attach the package, HTML and checksums. The workflow only builds verification artifacts. Publishing and tagging are maintainer actions.

[Package metadata](../packages/dashboard/package.json) · [Release notes](../CHANGELOG.md) · [Verification workflow](../.github/workflows/verify.yml)

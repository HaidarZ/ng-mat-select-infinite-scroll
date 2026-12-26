# Compatibility checks

`compatibility.json` is the target policy; support is established by passing checks, not peer declarations alone. Each fixture owns a lockfile. Every app installs the same tarball. Angular 18 and newer use the application builder. Angular 15–17 use the original browser builder.

All checks use the repository’s Node LTS pin. Some older Angular CLIs run outside their [official Node ranges](https://angular.dev/reference/versions). For your own app, follow the range for your Angular version.

```sh
nvm install
npm ci --prefix tools/build-library --ignore-scripts
npm run package
npm ci --prefix compat/angular-19 --ignore-scripts
npm run compat:check -- 19
npm ci --prefix tools/browser-tests --ignore-scripts
node tools/browser-tests/run.mjs 19
```

CI installs each fixture with `npm ci`. The tarball install reads the same lockfile and uses `--no-save` to keep the local archive out of it.

Run `npm run compat:generate` when changing `compatibility.json`; it overwrites the tracked consumer configurations. See [the tooling guide](../tools/README.md) for the generated files and script side effects. Local browser checks require installed Chrome; CI installs Playwright Chromium.

| Contract | Expected behavior | Reports |
| --- | --- | --- |
| Completion | `complete` immediately suppresses pending/future emissions, including changes while open; resetting allows a new dataset. | #62 compatibility, core audit |
| Lifetime | One listener per open panel; no emission after close/destroy; cancel deferred initialization and pending debounce. | #16, core audit |
| Geometry | Threshold uses actual panel dimensions, supports percentage/pixel distances and fractional measurements, and rejects invalid/negative values. | #17, #34 |
| Opening | Check a settled panel even without a scroll event; short lists can request a page, bounded by loading/completion and actual option growth. | #9, #16 |
| Loading | Optional `loading` suppresses emissions and resumes checks on completion; the consumer owns HTTP, failure/retry, cancellation and cross-select caching. | #49 |
| Selection | Append preserves the viewport, active keyboard option, and selected values; Arrow Down continues into the new page. Retain selected options during resets. See [keyboard navigation](../docs/RECIPES.md#keyboard-navigation). | #6, #19 |
| Imports | Both standalone directive and existing NgModule work; standard MatSelect is covered, MatLegacySelect is a separate integration. | #21, #43, #62 |

Browser results are written under ignored `artifacts/`. The [CI workflow](../.github/workflows/ci.yml) runs the full matrix and checks that every result refers to the same tarball.

The [dependency maintenance notes](../CONTRIBUTING.md#dependency-maintenance) explain the build tool overrides. Regenerate manifests and lockfiles together when changing them.

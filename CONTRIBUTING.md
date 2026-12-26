# Contributing

Run `nvm install` at the repository root to use the Node LTS version in [`.nvmrc`](.nvmrc) for all builds and tests. Run `npm ci --ignore-scripts`, `npm test` and `npm run build`. Vitest runs the unit tests in jsdom. The workspace build goes to `dist/workspace`.

The demo and [browser checks](compat/README.md) install the release tarball. Build it separately with the oldest supported Angular compiler.

```sh
npm ci --prefix tools/build-library --ignore-scripts
npm run package
```

Run `npm run format` before submitting changes. CI checks formatting, builds both targets, runs the demo and tests the tarball with standalone and NgModule imports. The [tooling guide](tools/README.md) describes the scripts.

## Dependency maintenance

Update Angular core, CLI and Material together in the workspace and demo with `ng update`. Commit the lockfiles and run `npm audit --package-lock-only` in each affected project. The library shares Angular and RxJS with the consuming app through peer dependencies.

[compatibility.json](compatibility.json) pins the minimum and latest tested releases in each major. Update the latest rows as upstream patches arrive. Run `npm run compat:generate`, refresh affected lockfiles and run `npm run check:policy`. Adding a supported Angular major is a minor release. Raising the minimum is a major release.

Older versions stay isolated for compatibility tests. Serve only their static build output. Keep the workspace and demo free of overrides. When a pinned toolchain has a critical advisory, scope the exception to the affected builder or test app and remove it once upstream supplies a fix. A row’s `minimumOverrides` replaces `overrides` for the minimum test.

## Releases

The [publishing workflow](.github/workflows/npmpublish.yml) runs the full compatibility matrix and demo checks before publishing the tested tarball. Publish a GitHub prerelease for `next`, or a stable release for `latest`. The release tag must match the package version, optionally prefixed with `v`. The workflow can also be started manually from Actions.

Publishing uses npm Trusted Publishing. Its GitHub configuration is owner `HaidarZ`, repository `ng-mat-select-infinite-scroll`, workflow `npmpublish.yml`, environment `npm`, with `npm publish` allowed. See [npm's setup instructions](https://docs.npmjs.com/trusted-publishers/).

The 6.x line publishes to `latest`. The separate `support/5.x` maintenance branch publishes to `legacy`. Publish maintenance releases with GitHub's `--latest=false` option to preserve the mainline release as **Latest**. Keep the maintenance branch separate from `master`.

For stable releases, review the tested tarball, compatibility results, and documented limitations. A manual stable run requires the exact `approved_version`; a published GitHub release supplies it through the tag.

The [feedback record](docs/releases/6.0.0-feedback.json) keeps the existing real-project validation evidence. See [the release checker guide](tools/README.md#reading-the-release-checker) for flags and checks.

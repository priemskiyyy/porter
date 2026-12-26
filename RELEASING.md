# Releasing the packages

All packages share one version line. Each has its own GitHub release tag, and one publishing workflow serves them all. Pushes and verification runs publish nothing.

The release tag uses the package name without its scope: `<name>-v<version>`, for example `porter-s3-v0.1.0` for `@priemskiyyy/porter-s3`. The publish workflow resolves the package from the tag, verifies its metadata and changelog entry, runs the test workflows (packages, format, floors, docs, examples and integration), and publishes the verified tarball from `.artifacts/release/<package>/` with provenance after checking its checksum. It publishes the tarball that was tested, not a rebuild. Prereleases use the `next` dist-tag, and stable releases use `latest`.

Publish `@priemskiyyy/porter` first, then the transports and adapters (`porter-xhr` before the adapters that take a transport in their examples), then the bindings, `@priemskiyyy/porter-react`, `-vue`, `-solid` and `-svelte`, then `@priemskiyyy/porter-devtools`, which peers on all four. Dependents declare the matching minor as a peer dependency, so a dependent published before the core cannot be installed. The publish job checks this and fails when the core its package peers on is not on the registry yet.

## Before the first release

Do these once, in order.

1. **Make the repository public.** Provenance is not generated for a private repository, and branch protection, Pages and private vulnerability reporting need a public repository or a paid plan. Nothing below works before this.
2. **Push a branch and run every workflow once**, using **Run workflow** for the ones with `workflow_dispatch`: `common-format`, `packages-test`, `packages-verify`, `packages-floors`, `docs-test`, `examples-test` and `integration-test`. Until they have run, the pnpm version, the artifact hand-off to the publish job and the Docker integration suite are untested on GitHub. Fix what they find before any tag.
3. **Create the `npm` environment** in the repository settings with a required reviewer and a deployment tag policy of `porter*-v*`. Without one, GitHub creates the environment on first use with no reviewer, and the trusted publisher trusts it. For a solo maintainer, turn off "prevent self-review".
4. **Configure branch protection** with the exact check contexts GitHub lists after the first runs. The job named `test` exists in several workflows, so use the full context names shown in the checks list.
5. **Reserve the package names**, then register the trusted publisher for each (below). Reserving publishes an inert placeholder that no range ever installs, so the first real version is published by the workflow and carries provenance.

## Reserve the names

The package must exist before its trusted publisher can be configured. Publish a placeholder under a `reserved` dist-tag, never `latest`, from an authenticated maintainer's machine:

```sh
npm login
npm whoami
mkdir -p .artifacts/reserve && cd .artifacts/reserve
for name in porter porter-amplify porter-devtools porter-expo porter-firebase porter-firebase-react-native porter-gcs porter-http porter-memory porter-opfs porter-react porter-react-native-blob-util porter-s3 porter-solid porter-supabase porter-svelte porter-tus porter-vue porter-xhr; do
  mkdir -p "$name" && cd "$name"
  printf '{"name":"@priemskiyyy/%s","version":"0.0.0-reserved","description":"Reserved. Not a release.","license":"MIT"}\n' "$name" > package.json
  npm publish --access public --tag reserved
  cd ..
done
```

Check the list against `packages/` and `packages/adapters/` first: it must name every published package. Then register the trusted publisher of every package and require two-factor authentication, changing the name each time:

```sh
npm trust github @priemskiyyy/porter --file publish.yml --repository priemskiyyy/porter --environment npm --allow-publish
npm access set mfa=publish @priemskiyyy/porter
```

`npm trust` needs npm 11.15 or later; older versions leave out the permission the registry requires and fail with a bare `400 Bad Request`. All packages use the GitHub owner `priemskiyyy`, repository `porter`, workflow `publish.yml` and environment `npm`. Trusted publishing uses GitHub's short-lived OIDC identity, so the repository needs no npm token.

## Prepare a release

1. Update the package versions and their entries in `CHANGELOG.md` together. Date the entries, because `Unreleased` blocks publishing. An entry's heading is `## <package> <version> - <date>`, and `verify:release` parses it literally.
2. Run `pnpm check:release` and `pnpm test:examples`. They need no credentials and no device.
3. Merge into `main` and check GitHub Actions on that revision.
4. Create a GitHub release with the package's tag, in publishing order. Mark prerelease versions as prereleases.
5. Approve the publish job in the GitHub `npm` environment once its verification jobs pass.

Do not reuse a published version. Prepare a new patch version and changelog entry for a release fix.

## What the release checks do not cover

No adapter is run against its provider's real backend or on a device in continuous integration. See the [verification matrix](docs/verification.md). Before a stable release of an adapter, run it once by hand in a real application against a real project of that provider, on a device where it runs on one, and say in the release notes what you ran.

## When a release goes wrong

- **A bad version is live.** Do not unpublish: it breaks everyone who installed it, and npm allows it only for a short window. Publish a fixed patch version and deprecate the bad one with a message that names the fix:

  ```sh
  npm deprecate "@priemskiyyy/porter-s3@0.1.0" "Broken create mode. Use 0.1.1."
  ```

- **`latest` points at a bad version.** Move it back while the fix is prepared:

  ```sh
  npm dist-tag add @priemskiyyy/porter-s3@0.1.0 latest
  ```

- **Some packages published and others did not.** Each package is its own release, so finish in the publishing order above. A dependent that peers on an unpublished core cannot be installed, so the failure is loud and nothing is half-installed.
- **A credential or a trusted publisher is suspect.** Remove the trusted publisher from the package's settings on npmjs.com, rotate the maintainer's credentials, and re-register it after the cause is fixed.
- **Published by mistake.** A version younger than 72 hours with no dependents can be removed with `npm unpublish`. Otherwise deprecate it and publish a patch.

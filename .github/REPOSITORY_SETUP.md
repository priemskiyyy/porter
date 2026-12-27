# Repository setup

The repository is [priemskiyyy/porter](https://github.com/priemskiyyy/porter). These settings complement the files checked into the project. Adding the files enables none of them.

## Documentation

1. Select **GitHub Actions** as the Pages source in the repository settings.
2. Run the `docs-deploy` workflow once the documentation is on `main`.
3. Check the deployed site, its canonical URLs, its sitemap, its mobile navigation and the Parcel demo at `/demo/`.
4. Add the live documentation URL to the repository's About section.

The deployment workflow takes the site URL and base path from its environment. For another host, set `DOCS_SITE_URL` and `DOCS_BASE_PATH` when building. Set `DOCS_REPOSITORY_URL` if the repository moves.

## Still missing: a logo and a social image

The project has a favicon and nothing else, so the documentation emits no `og:image`. When an image exists, add a 1200 by 630 PNG under `docs/public/`, emit `og:image` and `og:image:alt` from `docs/.vitepress/config.ts`, assert them in `scripts/verify-docs.mjs`, and upload the same image as the repository's social preview.

## Discovery

Suggested topics: `file-upload`, `uploads`, `s3`, `supabase`, `firebase-storage`, `tus`, `expo`, `react-native`, `typescript`, `react`, `vue`, `solid`, `svelte`.

## Contributions and releases

- The repository must be public before the first release: provenance, branch protection and Pages need it.

- Issue forms and the pull request template are in `.github`.
- Enable private vulnerability reporting in the Security settings if a maintainer can monitor it. A library that sends signed requests and files will receive security reports, and they should not arrive as public issues.
- Configure branch protection or a ruleset after the required checks have run once. Require the job names, which are unique across the workflows: `packages-test (node 22.18.0, react 19.2.0)`, `packages-test (node 24, react 19.2.8)`, `packages-attack`, `packages-verify`, `common-format`, `docs-test`, `examples-test` and the `floor (...)` checks. `integration-test` needs Docker and runs on `main` and before a release, so leave it out of the required list for pull requests.
- In the Actions settings, allow only actions from GitHub and require full-length commit SHAs. Every workflow already pins its actions, and `dependabot.yml` proposes their updates.
- Add a `CODEOWNERS` file that names a maintainer for `.github/`, `scripts/`, `pnpm-workspace.yaml` and the package manifests, and turn on the rule that requires their review, so a change to what publishes needs a second look.
- Create the `npm` environment with a required reviewer and a deployment tag policy of `porter*-v*`. The publish job waits for that approval, and only a release tag can reach it.
- Follow [RELEASING.md](../RELEASING.md) for publication, starting with making the repository public and reserving the package names that trusted publishing needs.

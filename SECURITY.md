# Security

Report a vulnerability privately through [GitHub's private vulnerability reporting](https://github.com/priemskiyyy/porter/security/advisories/new), not in a public issue. Include the package and its version, the storages and options involved, and the smallest example that shows the problem, with signed URLs, tokens, keys and personal data removed.

Fixes go into the latest release of each package, as a new patch version with its changelog entry. The advisory is published once that release is on npm.

Porter never holds a credential: your backend signs every request, or your application's SDK carries its own session. Diagnostics and the devtools carry no key, URL, header or byte. A key segment is refused when it is empty, a dot segment, or holds a separator, but a scope is an address, not a permission: authorization stays with your backend and your provider's rules.

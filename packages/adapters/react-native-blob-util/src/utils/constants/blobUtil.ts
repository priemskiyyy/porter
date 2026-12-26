/** The folder of `fs.dirs.DocumentDir` a storage owns when `directory` is not set. */
export const DEFAULT_DIRECTORY = "porter";

/** The start of every file a write or an upload stages in `fs.dirs.CacheDir`. */
export const STAGING_PREFIX = "porter-staging-";

/** The scheme of a file URI, which the SDK asks be removed from a path it is given. */
export const FILE_SCHEME = "file://";

/** The characters of a path that iOS reads back unchanged when it parses a raw body's path as a URL: a `#`, a `?` and a percent escape are not among them. */
export const PLAIN_PATH = /^[A-Za-z0-9/._-]+$/;

/** An http or https URL with no whitespace, the only kind a request is sent to: the SDK reads a file URL from disk instead. */
export const HTTP_URL = /^https?:\/\/\S+$/i;

import type { AmplifyPath } from "src/types/AmplifyPath";

// A prefix of the identity stays a function, which Amplify calls with the
// session's identity; a string prefix makes a plain path.
export const getPath = (prefix: AmplifyPath, key: string): AmplifyPath => {
  if (typeof prefix === "string") {
    return `${prefix}${key}`;
  }

  return (context) => `${prefix(context)}${key}`;
};

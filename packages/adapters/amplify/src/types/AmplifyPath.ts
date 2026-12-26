/**
 * Where an object lives, as Amplify Gen 2's `path` takes it: a string, or a
 * function of the signed-in identity that answers one. Amplify calls the
 * function itself, with the identity of the current session.
 *
 * @example
 * ```ts
 * const path: AmplifyPath = ({ identityId }) => `private/${identityId}/`;
 * ```
 */
export type AmplifyPath =
  string | ((context: { identityId?: string | undefined }) => string);

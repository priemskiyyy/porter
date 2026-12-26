/**
 * Which bucket an operation goes to: its name in your Amplify outputs, or its
 * S3 name and region.
 *
 * @example
 * ```ts
 * const bucket: AmplifyBucket = { bucketName: "photos-1a2b3c", region: "eu-central-1" };
 * ```
 */
export type AmplifyBucket = string | { bucketName: string; region: string };

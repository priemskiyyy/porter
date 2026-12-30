import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { SupabaseFileApiLike } from "src/types/SupabaseFileApiLike";
import type { SupabaseOptions } from "src/types/SupabaseOptions";
import type { SupabaseStorage } from "src/types/SupabaseStorage";
import type { SupabaseStorageLike } from "src/types/SupabaseStorageLike";
import { DEFAULT_CONTENT_TYPE } from "src/utils/constants/supabase";
import { getDownload } from "src/utils/getDownload";
import { getDownloadError } from "src/utils/getDownloadError";
import { getExpiresIn } from "src/utils/getExpiresIn";
import { getInfoMetadata } from "src/utils/getInfoMetadata";
import { getObjectPath } from "src/utils/getObjectPath";
import { getSignedUri } from "src/utils/getSignedUri";
import { getSigningPath } from "src/utils/getSigningPath";
import { getSupabaseError } from "src/utils/getSupabaseError";
import { getSupabaseStatus } from "src/utils/getSupabaseStatus";
import { getUploadBody } from "src/utils/getUploadBody";
import { getUploadOptions } from "src/utils/getUploadOptions";
import { isReactNativeFormData } from "src/utils/isReactNativeFormData";
import { readBlob } from "src/utils/readBlob";
import { throwUnlessMissing } from "src/utils/throwUnlessMissing";

/**
 * A storage over one Supabase Storage bucket, through the supabase-js client
 * your app already created and signed in. Supabase refuses to overwrite in
 * `create` mode itself; signed URLs expire on the Porter clock.
 *
 * @example
 * ```ts
 * const client = createClient(url, publishableKey);
 * const porter = new Porter({ storages: { photos: supabase({ sdk: client.storage, bucket: "photos" }) } });
 * ```
 */
export const supabase = <TSdk extends SupabaseStorageLike>({
  sdk,
  bucket,
  access,
}: SupabaseOptions<TSdk>): SupabaseStorage<TSdk> => {
  const expiresIn = getExpiresIn(access?.expiresIn);

  const run = async (
    { key, mode, source, metadata }: WriteRequest<"blob" | "bytes">,
    { signal, stage, progress, effect }: AttemptContext,
  ): Promise<AdapterCommit> => {
    const contentType = metadata.contentType ?? DEFAULT_CONTENT_TYPE;

    if (source.kind === "blob" && isReactNativeFormData()) {
      throw new PorterError({
        code: "UNSUPPORTED",
        message:
          "React Native's FormData sends a Blob part without its bytes: write bytes instead.",
      });
    }

    stage("transferring");
    progress(0, source.size);

    if (signal.aborted) {
      throw new PorterError({ code: "CANCELLED" });
    }

    effect("unknown");

    // supabase-js takes no signal for an upload, so one in flight runs to its end.
    // Every request failure answers { error }, so a rejection is the client failing to make the request.
    let answer: Awaited<ReturnType<SupabaseFileApiLike["upload"]>>;

    try {
      answer = await sdk.from(bucket).upload(
        getObjectPath(key),
        getUploadBody(source, contentType),
        getUploadOptions({
          source,
          contentType,
          upsert: mode === "upsert",
          custom: metadata.custom,
        }),
      );
    } catch (thrown) {
      effect("none");

      throw new PorterError({
        code: "PROVIDER",
        cause: thrown instanceof Error ? thrown : undefined,
      });
    }

    if (answer.error !== null) {
      const status = getSupabaseStatus(answer.error);

      // A refusal kept nothing; a server error or no answer may have kept the file.
      if (status !== null && status < 500) {
        effect("none");
      }

      throw getSupabaseError(answer.error);
    }

    progress(source.size, source.size);

    return {
      metadata: {
        size: source.size,
        contentType,
        modified: null,
        custom: metadata.custom,
      },
    };
  };

  const storage: SupabaseStorage<TSdk> = {
    name: "supabase",
    native: sdk,
    operations: {
      write: {
        sources: ["blob", "bytes"],
        modes: ["create", "upsert"],
        createSession: (request) => ({
          run: (context) => run(request, context),
        }),
      },
      stat: async (key) => {
        const answer = await sdk.from(bucket).info(getObjectPath(key));

        if (answer.error !== null) {
          return throwUnlessMissing(answer.error);
        }

        return getInfoMetadata(answer.data);
      },
      read: async (key, { signal, size }) => {
        const answer = await getDownload(
          sdk.from(bucket).download(getObjectPath(key), undefined, {
            signal,
            cache: "no-cache",
          }),
        );

        if (answer.error !== null) {
          return throwUnlessMissing(await getDownloadError(answer.error));
        }

        if (answer.data.size > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        return readBlob(answer.data);
      },
      remove: async (key) => {
        const answer = await sdk.from(bucket).remove([key]);

        if (answer.error !== null) {
          throwUnlessMissing(answer.error);

          return "missing";
        }

        // Row-level security answers an empty list for an object the caller may not delete.
        if (answer.data.length === 0) {
          const info = await sdk.from(bucket).info(getObjectPath(key));

          if (info.error !== null) {
            throwUnlessMissing(info.error);

            return "missing";
          }

          throw new PorterError({
            code: "UNAUTHORIZED",
            message:
              "The object exists, and a policy did not let it be removed.",
          });
        }

        return "removed";
      },
      access: async (key, { clock }) => {
        const path = getSigningPath(key);

        // Read before signing, so the expiry never runs past the provider's own.
        const signedAt = clock.now();

        const answer = await sdk.from(bucket).createSignedUrl(path, expiresIn);

        if (answer.error !== null) {
          return throwUnlessMissing(answer.error);
        }

        return {
          uri: getSignedUri(answer.data.signedUrl),
          expires: { at: signedAt + expiresIn * 1_000 },
        };
      },
    },
  };

  return Object.freeze(storage);
};

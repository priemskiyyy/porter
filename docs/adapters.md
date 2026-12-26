---
description: "Choose a Porter adapter: HTTP for any presigned URL, S3 for multipart, Google Cloud Storage for resumable uploads, Supabase, Firebase, React Native Firebase, AWS Amplify, tus for resumable uploads, Expo or react-native-blob-util for local files, OPFS for durable browser files, and memory for tests."
---

# Choose an adapter

Every adapter translates one provider onto the same contract. The table shows what each one can do; the types enforce the same limits, so an unsupported source, mode or method is a compile error.

| Adapter                                                      | Sources          | Modes                      | Operations                        | Progress        |
| ------------------------------------------------------------ | ---------------- | -------------------------- | --------------------------------- | --------------- |
| [HTTP](adapters/http.md)                                     | the transport's  | what your backend enforces | write                             | the transport's |
| [S3 and R2](adapters/s3.md)                                  | the transport's  | what your backend enforces | write, single or multipart        | per part        |
| [Google Cloud Storage](adapters/gcs.md)                      | the transport's  | what your backend enforces | write, resumable                  | per chunk       |
| [Supabase](adapters/supabase.md)                             | blob, bytes      | create, upsert             | write, stat, read, remove, access | start and end   |
| [Firebase](adapters/firebase.md)                             | blob, bytes      | upsert                     | write, stat, read, remove, access | the upload task |
| [AWS Amplify](adapters/amplify.md)                           | blob, bytes      | create, upsert             | write, stat, read, access         | the upload task |
| [React Native Firebase](adapters/firebase-react-native.md)   | uri              | upsert                     | write, stat, remove, access       | the upload task |
| [tus](adapters/tus.md)                                       | blob, bytes, uri | what your server enforces  | write, resumable                  | per chunk       |
| [Expo](adapters/expo.md)                                     | uri, bytes       | upsert                     | write, stat, read, remove, access | one step        |
| [React Native blob util](adapters/react-native-blob-util.md) | uri, bytes       | upsert                     | write, stat, read, remove, access | one step        |
| [OPFS](adapters/opfs.md)                                     | bytes, blob      | upsert                     | write, stat, read, remove, access | per chunk       |
| [Memory](adapters/memory.md)                                 | bytes, blob      | create, upsert             | write, stat, read, remove, access | one step        |

Three transports send the HTTP adapters' requests: [`xhrTransport()`](adapters/xhr.md) in a browser or React Native, [`expoTransport()`](adapters/expo.md) in Expo and [`blobUtilTransport()`](adapters/react-native-blob-util.md) in a bare React Native app, the last two streaming file URIs from disk.

## Which one

- **Your own backend signs uploads** to any store: [HTTP](adapters/http.md). S3, R2, Google Cloud Storage, Azure SAS and Supabase signed uploads all work.
- **Large files to S3 or R2** that should resume by part: [S3](adapters/s3.md).
- **Large files to Google Cloud Storage** that should resume from the bucket's offset: [Google Cloud Storage](adapters/gcs.md).
- **A Supabase project**: [Supabase](adapters/supabase.md), or [tus](adapters/tus.md) against Supabase's resumable endpoint for large files and React Native.
- **Firebase**: [Firebase](adapters/firebase.md) on the web, [React Native Firebase](adapters/firebase-react-native.md) in a native app.
- **An Amplify Gen 2 app**: [AWS Amplify](adapters/amplify.md), over the aws-amplify/storage functions it already configured.
- **Files on the device**: [Expo](adapters/expo.md) in an Expo app, [React Native blob util](adapters/react-native-blob-util.md) in a bare React Native one, and [OPFS](adapters/opfs.md) in a browser, for drafts and files waiting to upload that survive a reload.
- **Tests and demos**: [Memory](adapters/memory.md), or the mock storage from `@priemskiyyy/porter/mock`.

Cloudflare R2, Images and Stream, and any other provider that hands out a signed URL, go through these adapters: see [other providers](providers.md). Something else? [Writing an adapter](writing-an-adapter.md) covers the contract and the conformance suite.

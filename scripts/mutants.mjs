// Each mutant is a wrong answer that no crash would reveal: a guard quietly
// removed, a boundary widened. A caught mutant proves a test watches it.
export const mutants = [
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    (this.#effect !== "unknown" || this.#mode === "upsert") &&',
    replace: "    true &&",
    describes: "a create whose bytes may have arrived replayed anyway",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    RETRYABLE_ERRORS[error.code] &&",
    replace: "",
    describes: "a failure no attempt can get past retried anyway",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    this.#attempt < this.#options.retry.attempts &&",
    replace: "",
    describes: "a write retried past its attempt budget",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    if (variant.status !== "succeeded") {',
    replace: "    if (true) {",
    describes: "a finished write aborted, letting abort cleanup undo it",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "        this.#attempt !== attempt ||",
    replace: "        false ||",
    describes: "a callback from an earlier attempt moving a later one",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "        this.#commit !== null\n      ) {",
    replace: "        false\n      ) {",
    describes: "a commit taken back by a later report",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '      this.#phase = { kind: "DRAINING", session: phase.session };',
    replace: '      this.#phase = { kind: "SETTLED" };',
    describes: "a session never disposed after its in-flight attempt settled",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    if (this.#options.signal?.aborted === true) {",
    replace: "    if (false) {",
    describes: "a write whose signal was already aborted reaching the provider",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "      progress: this.#progress.take() ?? this.#store.get().progress,",
    replace: "      progress: this.#store.get().progress,",
    describes: "the latest progress sample lost at the end of a transfer",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "      earlier ?? (await session.run(this.#createAttemptContext(attempt)));",
    replace:
      "      null ?? (await session.run(this.#createAttemptContext(attempt)));",
    describes: "a retry after the commit sending the file again",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    if (confirm === undefined) {",
    replace: "    if (true) {",
    describes:
      "an adapter's confirmation skipped, so the provider's commit passes as the application's",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferQueue.ts",
    find: "    if (this.#waiting.length >= capacity + free) {",
    replace: "    if (this.#waiting.length >= capacity) {",
    describes: "a write a free slot would take refused as waiting",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "        if (limit !== null && size > limit) {",
    replace: "        if (false) {",
    describes: "a source of unknown size sent past its limit",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    (error.retryAfter ?? 0) <= this.#options.retry.delay.maximum;",
    replace: "    true;",
    describes: "a provider's long Retry-After parking a transfer",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferQueue.ts",
    find: "    while (this.#running < this.#options.concurrency) {",
    replace: "    while (true) {",
    describes: "more writes running at once than the concurrency allows",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferQueue.ts",
    find: "    if (this.#waiting.length >= capacity + free) {",
    replace: "    if (false) {",
    describes: "a write admitted beyond the queue's capacity",
  },
  {
    file: "packages/core/src/utils/internal/transfers/ProgressThrottle.ts",
    find: "      now - this.#publishedAt >= PROGRESS_INTERVAL",
    replace: "      true",
    describes: "every progress sample published, unthrottled",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferRegistry.ts",
    find: "      this.#ended.splice(0, Math.max(0, this.#ended.length - this.#history)),",
    replace: "      this.#ended.splice(0, 0),",
    describes: "ended transfers kept beyond the history",
  },
  {
    file: "packages/core/src/utils/internal/transfers/getValidationError.ts",
    find: "  if (maximum !== null && source.size !== null && source.size > maximum) {",
    replace: "  if (false) {",
    describes: "a source over the size limit sent anyway",
  },
  {
    file: "packages/core/src/utils/internal/transfers/getValidationError.ts",
    find: 'const type = contentType?.trim() ?? "";',
    replace: 'const type = contentType?.trim() ?? "image/png";',
    describes: "a source with no content type passing an allow list",
  },
  {
    file: "packages/core/src/utils/internal/transfers/matchesContentType.ts",
    find: '  if (type === "") {',
    replace: "  if (false) {",
    describes: "an empty content type passed an allow list with */*",
  },
  {
    file: "packages/core/src/utils/internal/keys/getSegment.ts",
    find: '    segment === ".." ||',
    replace: "",
    describes: "a dot-dot segment accepted in a key",
  },
  {
    file: "packages/core/src/utils/internal/runtime/Runtime.ts",
    find: "    if (signal?.aborted === true) {",
    replace: "    if (false) {",
    describes:
      "an operation whose signal was already aborted reaching the provider",
  },
  {
    file: "packages/adapters/http/src/utils/isRefusal.ts",
    find: "  (status >= 400 && status < 500) || status === INSUFFICIENT_STORAGE;",
    replace: "  true;",
    describes:
      "an HTTP server error reported as storing nothing, so a create replays",
  },
  {
    file: "packages/adapters/http/src/utils/isRefusal.ts",
    find: "  (status >= 400 && status < 500) || status === INSUFFICIENT_STORAGE;",
    replace: "  status >= 400 && status < 500;",
    describes: "a full server's refusal left as an unknown effect",
  },
  {
    file: "packages/adapters/s3/src/utils/createMultipartSession.ts",
    find: "    if (uploadId === null || completed) {",
    replace: "    if (uploadId === null) {",
    describes: "a completed S3 multipart upload aborted by its cleanup",
  },
  {
    file: "packages/adapters/s3/src/utils/createMultipartSession.ts",
    find: "    throwIfCancelled(signal);\n\n    const metadata",
    replace: "    const metadata",
    describes:
      "an S3 multipart upload stopped as its last stage was told completed anyway",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: "      if (status !== null && status < 500) {",
    replace: "      if (true) {",
    describes: "a Supabase server error reported as storing nothing",
  },
  {
    file: "packages/adapters/memory/src/utils/MemoryStore.ts",
    find: '    if (mode === "create" && existing !== undefined) {',
    replace: "    if (false) {",
    describes: "a memory create overwriting an existing file",
  },
  {
    file: "packages/adapters/tus/src/tus.ts",
    find: "          upload.abort(false);",
    replace: "          upload.abort(true);",
    describes: "cancelling a tus write terminating the upload, a rollback",
  },
  {
    file: "packages/adapters/expo/src/expoFileSystem.ts",
    find: "    if (new sdk.Directory(destination.uri).exists) {",
    replace: "    if (false) {",
    describes: "an Expo write moved over a folder, which iOS deletes",
  },
  {
    file: "packages/adapters/xhr/src/xhrTransport.ts",
    find: "        if (forbidden !== null) {",
    replace: "        if (false) {",
    describes: "a signed header a browser drops sent anyway",
  },
  {
    file: "packages/svelte/src/utilities/internal/useObservableValue.svelte.ts",
    find: "    if (latest.observable !== current) {\n      return current.get();\n    }\n\n",
    replace: "",
    describes:
      "a Svelte value tearing between a new handle and the old one's state",
  },
  {
    file: "packages/devtools/src/PorterDevtools.ts",
    find: "    if (this.#dispose !== null) {",
    replace: "    if (false) {",
    describes: "the devtools mounted twice, recording every event twice",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "    if (answer.status >= 400 && answer.status < 500) {",
    replace: "    if (true) {",
    describes:
      "a Cloud Storage server error to the last chunk reported as storing nothing",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "EXPIRED_STATUSES.includes(answer.status) && untouched",
    replace: "EXPIRED_STATUSES.includes(answer.status)",
    describes:
      "an expired Cloud Storage session replaced after its last chunk may have completed it",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "const current = url;",
    replace: "const current = null;",
    describes:
      "a Cloud Storage retry opening a new session instead of resuming",
  },
  {
    file: "packages/adapters/memory/src/utils/readBlob.ts",
    find: '  if (typeof blob.arrayBuffer === "function") {',
    replace: "  if (true) {",
    describes:
      "a React Native Blob stored by memory read with the arrayBuffer it lacks",
  },
  {
    file: "packages/adapters/supabase/src/utils/readBlob.ts",
    find: '  if (typeof blob.arrayBuffer === "function") {',
    replace: "  if (true) {",
    describes:
      "a Supabase download read in React Native with the arrayBuffer its Blob lacks",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: '          preventOverwrite: mode === "create",',
    replace: "          preventOverwrite: false,",
    describes:
      "an Amplify create sent without preventOverwrite, so S3 overwrites",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "sent || (multipart && mayFollowCompletion(thrown));",
    replace: "multipart && mayFollowCompletion(thrown);",
    describes:
      "an Amplify multipart refusal after its last part reported as storing nothing",
  },
  {
    file: "packages/adapters/amplify/src/utils/isRefusal.ts",
    find: "  return status < 500 && status !== PRECONDITION_FAILED_STATUS;",
    replace: "  return status < 500;",
    describes:
      "an Amplify 412 that may be the SDK's own replay reported as storing nothing",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "  if (!isFileName(name)) {",
    replace: "  if (false) {",
    describes: "a signed path staged outside the Expo staging folder",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "  const file = new sdk.File(staged.uri, name);",
    replace: '  const file = new sdk.File(staged.uri, "upload.bin");',
    describes: "an Expo form file sent under a name the backend never signed",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "    if (kept !== null && kept !== total) {",
    replace: "    if (false) {",
    describes:
      "a Cloud Storage object holding fewer bytes than were sent passed as the commit",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: '        sessionType: "foreground",',
    replace: "",
    describes:
      "an Expo upload ran in a background session, which resends a request whose connection closed unanswered",
  },
  {
    file: "packages/adapters/xhr/src/xhrTransport.ts",
    find: '        if (request.kind === "form" && isReactNativeFormData()) {',
    replace: "        if (false) {",
    describes:
      "a form went out through React Native's FormData, which sends a file part built in JavaScript empty",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "      request.source.size === null ? options.validation.maximum : null;",
    replace: "      options.validation.maximum;",
    describes:
      "a file within its limit failed SIZE_LIMIT by progress that counted a form's own bytes",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '          (effect === "none" && earlier === "unknown")',
    replace: "          false",
    describes:
      "a refusal in a later attempt cleared the unknown effect an earlier attempt left",
  },
  {
    file: "packages/adapters/memory/src/memory.ts",
    find: "    if (signal.aborted) {",
    replace: "    if (false) {",
    describes:
      "a memory write cancelled as it began to transfer was stored anyway",
  },
  {
    file: "packages/adapters/expo/src/expoFileSystem.ts",
    find: "      if (signal.aborted) {",
    replace: "      if (false) {",
    describes:
      "an Expo file write cancelled as it began to transfer replaced the file anyway",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: "    if (signal.aborted) {",
    replace: "    if (false) {",
    describes:
      "a Supabase upload cancelled as it began to transfer was sent anyway",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "    if (signal.aborted) {",
    replace: "    if (false) {",
    describes:
      "an Amplify upload cancelled as it began to transfer was started anyway",
  },
  {
    file: "packages/adapters/firebase-react-native/src/firebaseReactNative.ts",
    find: "    if (signal.aborted) {",
    replace: "    if (false) {",
    describes:
      "a React Native Firebase upload cancelled as it began to transfer was started anyway",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilFileSystem.ts",
    find: '      await createFolder(destination.slice(0, destination.lastIndexOf("/")));\n\n      if (signal.aborted) {',
    replace:
      '      await createFolder(destination.slice(0, destination.lastIndexOf("/")));\n\n      if (false) {',
    describes:
      "a blob-util file write cancelled during staging replaced the file anyway",
  },
  {
    file: "packages/adapters/http/src/utils/constants/http.ts",
    find: '    408: "UNAVAILABLE",',
    replace: "",
    describes: "an http 408 was not retried",
  },
  {
    file: "packages/adapters/http/src/utils/isRefusal.ts",
    find: "  (status >= 400 && status < 500) || status === INSUFFICIENT_STORAGE;",
    replace: "  status < 500 || status === INSUFFICIENT_STORAGE;",
    describes:
      "an unexpected 2xx from an upload was reported as stored nothing",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "    if (answer.status >= 400 && answer.status < 500) {",
    replace: "    if (answer.status < 500) {",
    describes:
      "an unexpected answer to the last chunk was reported as stored nothing",
  },
  {
    file: "packages/adapters/http/src/http.ts",
    find: "thrown instanceof PorterError &&",
    replace: "false &&",
    describes:
      "an http upload refused by its transport before any send was reported as maybe stored",
  },
  {
    file: "packages/adapters/s3/src/utils/createSingleSession.ts",
    find: "thrown instanceof PorterError &&",
    replace: "false &&",
    describes:
      "an S3 upload refused by its transport before any send was reported as maybe stored",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "thrown instanceof PorterError &&",
    replace: "false &&",
    describes:
      "a Cloud Storage chunk refused by its transport before any send was reported as maybe stored",
  },
  {
    file: "packages/core/src/utils/internal/files/getReadResult.ts",
    find: "  if (bytes.length > maximum) {",
    replace: "  if (false) {",
    describes:
      "bytes an adapter returned past the read maximum reached the application",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "      if (existing === null && (await removeQuietly(folder, key))) {",
    replace: "      if (false) {",
    describes:
      "an OPFS write refused for want of createWritable left an empty file and an unknown effect",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/getSourcePath.ts",
    find: "    return decodeURIComponent(uri.slice(FILE_SCHEME.length));",
    replace: "    return uri.slice(FILE_SCHEME.length);",
    describes:
      "a percent-encoded picked file URI was looked up by its encoded path",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilFileSystem.ts",
    find: '        const encoded = path.split("/").map(encodeURIComponent).join("/");',
    replace: "        const encoded = path;",
    describes: "a file URI from access left a # or ? in a key unencoded",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "        await discard(sdk, staged);",
    replace: "        await sdk.fs.unlink(staged);",
    describes:
      "a failed cleanup replaced the response of a request that succeeded",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: "        getObjectPath(key),\n        getUploadBody(source, contentType),",
    replace: "        key,\n        getUploadBody(source, contentType),",
    describes: "a Supabase key with a # or ? addressed another object",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "      if (!started) {",
    replace: "      if (false) {",
    describes:
      "an Amplify multipart upload stayed unknown after its first part was under way",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: '    // The SDK drops a cancel that comes before its first request, and then completes the upload.\n    effect("unknown");',
    replace: "",
    describes:
      "an Amplify multipart upload cancelled before the SDK could stop it claimed nothing was stored",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    if (this.#phase.kind !== "QUEUED") {\n      return;\n    }\n\n    this.#attempt += 1;',
    replace: "    this.#attempt += 1;",
    describes: "a job ran for a transfer that a listener ended in the queue",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    if (this.#phase.kind !== "PENDING") {\n      leave();',
    replace: "    if (false) {\n      leave();",
    describes:
      "a transfer that a listener ended during enqueue was queued anyway",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    if (this.#phase.kind !== "RETRYING") {\n      leave();\n\n      return;\n    }',
    replace: "",
    describes:
      "a transfer that a listener ended during requeue was queued anyway",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    this.#announce();\n\n    if (state.status === "succeeded") {',
    replace: '    if (state.status === "succeeded") {',
    describes:
      "a transfer that ended before it started never announced its queueing",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferRegistry.ts",
    find: "      if (settled || !hasEnded(transfer)) {",
    replace: "      if (!hasEnded(transfer)) {",
    describes:
      "a transfer whose end was seen twice was counted twice in the history",
  },
  {
    file: "packages/core/src/testing/testHttpTransport.ts",
    find: "        sent <= 1,",
    replace: "        true,",
    describes:
      "the transport suite passed a platform that resends a request whose connection dropped",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferRegistry.ts",
    find: "    );\n    this.#onChange();\n  };",
    replace: "    );\n  };",
    describes:
      "the diagnostics snapshot kept a transfer the history had trimmed",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferRegistry.ts",
    find: "    if (hasEnded(transfer)) {\n      this.#onChange();\n",
    replace: "    if (hasEnded(transfer)) {\n",
    describes:
      "the diagnostics snapshot kept the old status of a transfer that ended as it joined",
  },
  {
    file: "packages/core/src/utils/internal/errors/getPorterError.ts",
    find: '    thrown.name === "PorterError" &&',
    replace: "    false &&",
    describes:
      "a PorterError from another copy of the core failed as PROVIDER, losing its code and Retry-After",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "!modes.includes(request.mode)",
    replace: "false",
    describes: "a mode the adapter did not declare reached its session",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "!sources.includes(request.source.kind)",
    replace: "false",
    describes: "a source kind the adapter did not declare reached its session",
  },
  {
    file: "packages/core/src/utils/Porter.ts",
    find: "Object.freeze({ ...storages })",
    replace: "storages",
    describes:
      "the storages stayed live, so a later change to the object changed the Porter",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "const next = Object.freeze({ at: clock.now() + delay });",
    replace: "const next = { at: clock.now() + delay };",
    describes:
      "a retrying state published a next deadline a listener could rewrite",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "error: Object.freeze({ code: error.code }),",
    replace: "error: { code: error.code },",
    describes:
      "an attempt-failed event published an error a listener could rewrite",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "error: Object.freeze({ code: state.error.code }),",
    replace: "error: { code: state.error.code },",
    describes:
      "a transfer-failed event published an error a listener could rewrite",
  },
  {
    file: "packages/core/src/utils/internal/runtime/Runtime.ts",
    find: "error: Object.freeze({ code: answer.error.code }),",
    replace: "error: { code: answer.error.code },",
    describes:
      "an operation-failed event published an error a listener could rewrite",
  },
  {
    file: "packages/core/src/utils/internal/transfers/getRetryDelay.ts",
    find: "Math.min(attempt - 1, MAXIMUM_BACKOFF_DOUBLINGS)",
    replace: "(attempt - 1)",
    describes: "a zero backoff turned into NaN after a thousand attempts",
  },
  {
    file: "packages/core/src/mock/createMockStorage.ts",
    find: "        if (index !== -1) {",
    replace: "        if (true) {",
    describes:
      "releasing an attempt a cancel had ended dropped another held attempt",
  },
  {
    file: "packages/core/src/mock/createTestClock.ts",
    find: "      if (!Number.isFinite(milliseconds) || milliseconds < 0) {",
    replace: "      if (false) {",
    describes: "the test clock advanced by NaN or backwards",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "          this.#effect === effect ||",
    replace: "          false ||",
    describes: "an effect reported again published an identical snapshot",
  },
  {
    file: "packages/core/src/testing/testStorageAdapter.ts",
    find: "        await cancelAfter(subject, 0),",
    replace: "        true,",
    describes: "the cancel check passed an adapter it never managed to cancel",
  },
  {
    file: "packages/core/src/testing/testStorageAdapter.ts",
    find: "      while (await cancelAfter(subject, told)) {",
    replace: "      while (false) {",
    describes: "the cancel check stopped a write only as it began to transfer",
  },
  {
    file: "packages/core/src/utils/internal/runtime/Runtime.ts",
    find: "    this.#report(storage, operation, answer);\n\n    return Promise.resolve(answer);",
    replace: "    return Promise.resolve(answer);",
    describes: "an operation refused before it started went unreported",
  },
  {
    file: "packages/core/src/utils/internal/runtime/Runtime.ts",
    find: "    this.#report(storage, operation, answer);\n\n    return Promise.resolve(answer);",
    replace:
      "    return Promise.resolve(answer).finally(() => this.#report(storage, operation, answer));",
    describes: "a refused read was announced after the end of the Porter",
  },
  {
    file: "packages/core/src/utils/internal/runtime/Runtime.ts",
    find: '    for (const abort of [...this.#aborts]) {\n      abort();\n    }\n\n    this.#diagnostics.invalidate();\n    this.#diagnostics.emitLast(() => ({ type: "porter-disposed" }));',
    replace:
      '    this.#diagnostics.invalidate();\n    this.#diagnostics.emitLast(() => ({ type: "porter-disposed" }));\n\n    for (const abort of [...this.#aborts]) {\n      abort();\n    }',
    describes: "the reads that a dispose ended were announced after it",
  },
  {
    file: "packages/core/src/utils/internal/runtime/Runtime.ts",
    find: 'this.#diagnostics.emitLast(() => ({ type: "porter-disposed" }));',
    replace: 'this.#diagnostics.emit(() => ({ type: "porter-disposed" }));',
    describes:
      "a listener that disposed the Porter as a transfer ended heard that end after it",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "this.#options.tell(() => this.#endOnce(variant));",
    replace: "this.#endOnce(variant);",
    describes: "the end of the Porter did not wait for a transfer that ends",
  },
  {
    file: "packages/core/src/utils/internal/diagnostics/Diagnostics.ts",
    find: "    this.tell(() => {\n      for",
    replace: "    [null].forEach(() => {\n      for",
    describes:
      "the end of the Porter did not wait for the event that led to it",
  },
  {
    file: "packages/core/src/utils/internal/operations/PendingOperation.ts",
    find: '    if (this.#state === "ANSWERED") {\n      return;',
    replace: "    if (false) {\n      return;",
    describes: "a read that had ended was announced as failed again",
  },
  {
    file: "packages/core/src/utils/internal/transfers/matchesContentType.ts",
    find: '  if (expected === "*/*") {',
    replace: "  if (false) {",
    describes: "the wildcard content type matched nothing",
  },
  {
    file: "packages/core/src/utils/internal/transfers/matchesContentType.ts",
    find: "const expected = getEssence(allowed);",
    replace: "const expected = allowed.toLowerCase().trim();",
    describes: "an allowed type with parameters never matched",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "this.#peak = Math.max(this.#peak, transferred);",
    replace: "this.#peak = transferred;",
    describes:
      "published progress went back when an attempt reported fewer bytes",
  },
  {
    file: "packages/core/src/utils/internal/keys/getSegment.ts",
    find: "    hasControlCharacter(segment) ||",
    replace: "    false ||",
    describes: "a key segment with a control character was accepted",
  },
  {
    file: "packages/core/src/utils/internal/keys/getSegment.ts",
    find: "    hasC1Control(segment) ||",
    replace: "    false ||",
    describes:
      "a key segment with a control character from U+0080 on was accepted",
  },
  {
    file: "packages/core/src/utils/internal/text/hasC1Control.ts",
    find: "code >= 0x80 && code <= 0x9f",
    replace: "code > 0x80 && code < 0x9f",
    describes: "the first and the last of the later control characters passed",
  },
  {
    file: "packages/core/src/utils/internal/keys/getSegment.ts",
    find: "    hasLoneSurrogate(segment)",
    replace: "    false",
    describes: "a key segment with an unpaired surrogate was accepted",
  },
  {
    file: "packages/core/src/utils/constants/defaults.ts",
    find: "DEFAULT_CONCURRENCY = 3;",
    replace: "DEFAULT_CONCURRENCY = 4;",
    describes: "the default concurrency changed silently",
  },
  {
    file: "packages/core/src/utils/constants/defaults.ts",
    find: "DEFAULT_QUEUE_CAPACITY = 1_000;",
    replace: "DEFAULT_QUEUE_CAPACITY = 999;",
    describes: "the default queue capacity changed silently",
  },
  {
    file: "packages/core/src/utils/constants/defaults.ts",
    find: "DEFAULT_HISTORY = 50;",
    replace: "DEFAULT_HISTORY = 51;",
    describes: "the default history changed silently",
  },
  {
    file: "packages/core/src/utils/constants/defaults.ts",
    find: "DEFAULT_ATTEMPTS = 3;",
    replace: "DEFAULT_ATTEMPTS = 4;",
    describes: "the default attempts changed silently",
  },
  {
    file: "packages/core/src/utils/constants/defaults.ts",
    find: "DEFAULT_RETRY_BASE = 500;",
    replace: "DEFAULT_RETRY_BASE = 400;",
    describes: "the default backoff base changed silently",
  },
  {
    file: "packages/core/src/utils/constants/defaults.ts",
    find: "DEFAULT_RETRY_MAXIMUM = 30_000;",
    replace: "DEFAULT_RETRY_MAXIMUM = 40_000;",
    describes: "the default backoff ceiling changed silently",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "(error.retryAfter ?? 0) <= this.#options.retry.delay.maximum;",
    replace: "(error.retryAfter ?? 0) < this.#options.retry.delay.maximum;",
    describes: "a Retry-After equal to the delay maximum ended the transfer",
  },
  {
    file: "packages/core/src/utils/constants/errors.ts",
    find: "  NETWORK: true,",
    replace: "  NETWORK: false,",
    describes: "a lost connection stopped being retried",
  },
  {
    file: "packages/core/src/utils/constants/errors.ts",
    find: "  RATE_LIMITED: true,",
    replace: "  RATE_LIMITED: false,",
    describes: "a rate limit stopped being retried",
  },
  {
    file: "packages/core/src/utils/constants/errors.ts",
    find: "  UNAVAILABLE: true,",
    replace: "  UNAVAILABLE: false,",
    describes: "an unavailable provider stopped being retried",
  },
  {
    file: "packages/core/src/utils/constants/errors.ts",
    find: "  UNAUTHORIZED: false,",
    replace: "  UNAUTHORIZED: true,",
    describes: "a refused credential started being retried",
  },
  {
    file: "packages/adapters/tus/src/tus.ts",
    find: "            if (canCompleteUpload(tusRequest, chunk, total)) {",
    replace: "            if (false) {",
    describes:
      "a tus upload whose last request was on the wire reported that it stored nothing",
  },
  {
    file: "packages/adapters/tus/src/tus.ts",
    find: "    !(Number.isInteger(chunkSize) && chunkSize > 0)",
    replace: "    !(chunkSize > 0)",
    describes: "a tus chunk size of half a byte sent empty requests forever",
  },
  {
    file: "packages/adapters/tus/src/tus.ts",
    find: "!Object.keys(uploadMetadata).every((key) => METADATA_KEY.test(key))",
    replace: "false",
    describes: "a tus metadata key that corrupts the header was sent",
  },
  {
    file: "packages/adapters/tus/src/utils/canCompleteUpload.ts",
    find: "offset + chunkSize >= total;",
    replace: "offset + chunkSize > total;",
    describes:
      "a tus upload whose chunk ended exactly at the end reported that it stored nothing",
  },
  {
    file: "packages/adapters/tus/src/utils/canCompleteUpload.ts",
    find: '    return request.getHeader(UPLOAD_LENGTH_HEADER) === "0";',
    replace: "    return false;",
    describes:
      "a tus empty file whose creation was on the wire reported that it stored nothing",
  },
  {
    file: "packages/adapters/tus/src/utils/isRefusal.ts",
    find: "    status === CONFLICT_STATUS &&\n    originalRequest?.getMethod() !== CREATION_METHOD",
    replace: "    false",
    describes:
      "a tus upload completed by a resend was reported as refused by its own copy's 409",
  },
  {
    file: "packages/adapters/tus/src/utils/isRefusal.ts",
    find: "    status === CONFLICT_STATUS &&\n    originalRequest?.getMethod() !== CREATION_METHOD",
    replace: "    status === CONFLICT_STATUS",
    describes: "a tus creation refused with 409 was reported as maybe stored",
  },
  {
    file: "packages/adapters/xhr/src/xhrTransport.ts",
    find: "          if (xhr.status === 0) {",
    replace: "          if (false) {",
    describes: "an XHR load event with status 0 was answered as a response",
  },
  {
    file: "packages/adapters/xhr/src/utils/getRawContentType.ts",
    find: "  if (isReactNative()) {",
    replace: "  if (false) {",
    describes: "a React Native raw body with no content type was never sent",
  },
  {
    file: "packages/adapters/xhr/src/utils/getRawContentType.ts",
    find: "  if (isReactNative()) {",
    replace: "  if (true) {",
    describes: "a browser XHR added a content type of its own to a raw body",
  },
  {
    file: "packages/adapters/xhr/src/utils/getForbiddenHeader.ts",
    find: "      isForbiddenOverride(lower, value)\n",
    replace: "      false\n",
    describes:
      "an XHR method override header was sent for a method Fetch forbids",
  },
  {
    file: "packages/adapters/xhr/src/utils/getResponseHeaders.ts",
    find: '(raw ?? "")',
    replace: "raw",
    describes: "React Native's null header string crashed the XHR transport",
  },
  {
    file: "packages/adapters/http/src/utils/getRetryAfter.ts",
    find: "  if (!HTTP_DATE.test(value.trim())) {",
    replace: "  if (false) {",
    describes:
      "a http Retry-After that is not a GMT date was read in the device's time zone",
  },
  {
    file: "packages/adapters/s3/src/utils/getRetryAfter.ts",
    find: "  if (!HTTP_DATE.test(value.trim())) {",
    replace: "  if (false) {",
    describes:
      "a s3 Retry-After that is not a GMT date was read in the device's time zone",
  },
  {
    file: "packages/adapters/gcs/src/utils/getRetryAfter.ts",
    find: "  if (!HTTP_DATE.test(value.trim())) {",
    replace: "  if (false) {",
    describes:
      "a gcs Retry-After that is not a GMT date was read in the device's time zone",
  },
  {
    file: "packages/adapters/s3/src/utils/getResponseError.ts",
    find: "  if (status !== CODED_STATUS) {",
    replace: "  if (false) {",
    describes: "an S3 error code was read from a status that carries none",
  },
  {
    file: "packages/adapters/s3/src/utils/isRefusal.ts",
    find: "  (status >= 400 && status < 500) || status === NOT_IMPLEMENTED_STATUS;",
    replace: "  true;",
    describes:
      "an S3 server error to a single upload was reported as storing nothing",
  },
  {
    file: "packages/adapters/s3/src/utils/isRefusal.ts",
    find: "  (status >= 400 && status < 500) || status === NOT_IMPLEMENTED_STATUS;",
    replace: "  status < 500;",
    describes:
      "an unexpected S3 answer to a single upload was reported as storing nothing",
  },
  {
    file: "packages/adapters/s3/src/utils/isRefusal.ts",
    find: "  (status >= 400 && status < 500) || status === NOT_IMPLEMENTED_STATUS;",
    replace: "  status >= 400 && status < 500;",
    describes: "an S3 501 was reported as maybe stored",
  },
  {
    file: "packages/adapters/s3/src/utils/constants/s3.ts",
    find: '    501: "PROVIDER",\n',
    replace: "",
    describes: "an S3 501 was retried as unavailable",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: '    return { "Content-Range": `bytes */${total}` };',
    replace: "    return {};",
    describes: "a GCS empty object was finalized without a Content-Range",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "      if (slow >= MAXIMUM_SLOW_ACKNOWLEDGEMENTS) {",
    replace: "      if (false) {",
    describes:
      "a GCS session that acknowledged a byte per chunk was resent without bound",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "      if (next - offset < length / 2) {",
    replace: "      if (next - offset < length) {",
    describes: "a GCS chunk kept at half its size did not reset the slow count",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: 'cache: "no-cache",',
    replace: 'cache: "default",',
    describes:
      "a Supabase read after an upsert returned the bytes the HTTP cache kept",
  },
  {
    file: "packages/adapters/supabase/src/utils/getDownload.ts",
    find: "    if (thrown instanceof TypeError) {",
    replace: "    if (false) {",
    describes:
      "a Supabase download that broke off was reported as a provider failure",
  },
  {
    file: "packages/adapters/supabase/src/utils/getDownload.ts",
    find: "    if (thrown instanceof TypeError) {",
    replace: "    if (true) {",
    describes:
      "every failure of a Supabase download was blamed on the connection",
  },
  {
    file: "packages/adapters/supabase/src/utils/getSignedUri.ts",
    find: 'signedUrl.replaceAll("%253F", "%3F")',
    replace: "signedUrl",
    describes: "a Supabase signed URL for a key with a ? did not open",
  },
  {
    file: "packages/adapters/supabase/src/utils/throwUnlessMissing.ts",
    find: "if (isNamed(error, MISSING_BUCKET)) {",
    replace: "if (false) {",
    describes: "a Supabase login that ended made every file look missing",
  },
  {
    file: "packages/adapters/supabase/src/utils/getSupabaseError.ts",
    find: "if (isNamed(error, REFUSED_KEY)) {",
    replace: "if (false) {",
    describes: "a key Supabase refuses was blamed on Supabase",
  },
  {
    file: "packages/adapters/supabase/src/utils/constants/supabase.ts",
    find: "/%(?:26|2B|3D|2C|3B|3A|40|24)/g",
    replace: "/%(?:zz)/g",
    describes:
      "a Supabase signed URL for a key with & or + addressed another object",
  },
  {
    file: "packages/adapters/supabase/src/utils/getUploadOptions.ts",
    find: 'if (source.kind === "bytes") {',
    replace: "if (false) {",
    describes:
      "Supabase custom metadata on a bytes write was corrupted in a browser",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: 'if (source.kind === "blob" && isReactNativeFormData()) {',
    replace: "if (false) {",
    describes: "a Supabase Blob on React Native uploaded an empty file",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: "throwUnlessMissing(info.error);",
    replace: "info.error;",
    describes:
      "a Supabase remove answered missing when the follow-up lookup failed",
  },
  {
    file: "packages/adapters/supabase/src/utils/getSupabaseError.ts",
    find: "if (error.code === INVALID_JWT_CODE) {",
    replace: "if (false) {",
    describes: "a Supabase expired session failed as a provider error",
  },
  {
    file: "packages/adapters/firebase/src/utils/waitForUpload.ts",
    find: "task.snapshot.bytesTransferred === 0 &&",
    replace: "true &&",
    describes:
      "a Firebase refusal after the last byte was sent reported that nothing was stored",
  },
  {
    file: "packages/adapters/firebase/src/firebase.ts",
    find: "if (isRangeNotSatisfiable(thrown)) {",
    replace: "if (false) {",
    describes: "a Firebase read of an empty object failed",
  },
  {
    file: "packages/adapters/firebase/src/utils/isRangeNotSatisfiable.ts",
    find: "thrown.status === 416",
    replace: "thrown.status >= 0",
    describes: "a Firebase read error that is no 416 read as an empty file",
  },
  {
    file: "packages/adapters/firebase/src/firebase.ts",
    find: "!(source.blob instanceof Blob)",
    replace: "false",
    describes: "a Firebase Blob from another realm uploaded the text undefined",
  },
  {
    file: "packages/adapters/firebase/src/utils/constants/firebase.ts",
    find: '"storage/no-download-url": "UNSUPPORTED",',
    replace: '"storage/no-download-url": "PROVIDER",',
    describes:
      "a Firebase object with no download token failed as a provider error",
  },
  {
    file: "packages/adapters/firebase/src/utils/constants/firebase.ts",
    find: '"auth/network-request-failed": "NETWORK",',
    replace: '"auth/network-request-failed": "PROVIDER",',
    describes:
      "a Firebase token provider that could not reach the network failed as a provider error",
  },
  {
    file: "packages/adapters/firebase-react-native/src/utils/getPutFilePath.ts",
    find: 'return uri.replace(/%/g, "%25");',
    replace: "return uri;",
    describes: "an Android content URI reached native decoded",
  },
  {
    file: "packages/adapters/firebase-react-native/src/firebaseReactNative.ts",
    find: "if (reference.fullPath !== key) {",
    replace: "if (false) {",
    describes:
      "a React Native Firebase key the SDK reads as another bucket's URL was used",
  },
  {
    file: "packages/adapters/firebase-react-native/src/utils/getFirebaseError.ts",
    find: "if (thrown instanceof PorterError) {",
    replace: "if (false) {",
    describes:
      "a React Native Firebase key refusal was reported as a provider error",
  },
  {
    file: "packages/adapters/firebase-react-native/src/utils/getFileMetadata.ts",
    find: "size: size ?? 0,",
    replace: "size,",
    describes: "a React Native Firebase empty object on iOS had no size",
  },
  {
    file: "packages/adapters/firebase-react-native/src/utils/runTask.ts",
    find: "if (task.cancel() || retries === 0) {",
    replace: "if (true) {",
    describes:
      "a React Native Firebase cancel the SDK dropped was never sent again",
  },
  {
    file: "packages/adapters/firebase-react-native/src/utils/runTask.ts",
    find: "if (task.cancel() || retries === 0) {",
    replace: "if (task.cancel() || false) {",
    describes: "a React Native Firebase cancel was retried without bound",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "if (!isHeaderMetadata(metadata.custom)) {",
    replace: "if (false) {",
    describes: "Amplify metadata that cannot be an HTTP header was sent",
  },
  {
    file: "packages/adapters/amplify/src/utils/isRefusal.ts",
    find: "LOCAL_ERRORS.includes(thrown.name)",
    replace: "false",
    describes:
      "an Amplify validation error that sent nothing left the effect unknown",
  },
  {
    file: "packages/adapters/amplify/src/utils/constants/amplify.ts",
    find: 'NetworkError: "NETWORK",',
    replace: 'NetworkError: "PROVIDER",',
    describes: "an Amplify Node network failure was not retried",
  },
  {
    file: "packages/adapters/amplify/src/utils/constants/amplify.ts",
    find: 'EntityTooLarge: "SIZE_LIMIT",',
    replace: 'EntityTooLarge: "PROVIDER",',
    describes: "an Amplify EntityTooLarge failed as a provider error",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "if (transferredBytes >= source.size) {",
    replace: "if (false) {",
    describes:
      "an Amplify multipart create whose parts all left before one failed was retried",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "if (!started) {",
    replace: "if (false) {",
    describes:
      "an Amplify multipart create whose part failed before the last byte left was never retried",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "porterWrite = context.clock.random().toString(36).slice(2);",
    replace: 'porterWrite = "fixed";',
    describes:
      "two Amplify writes to one key shared a resumable upload's parts",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "if (porterWrite === null) {",
    replace: "if (true) {",
    describes: "an Amplify write drew a new resumable token on every attempt",
  },
  {
    file: "packages/adapters/memory/src/memory.ts",
    find: "Number.isFinite(limit.bytes) &&",
    replace: "true &&",
    describes: "a memory quota of NaN or infinity switched the byte quota off",
  },
  {
    file: "packages/adapters/memory/src/memory.ts",
    find: "limit.files >= 0",
    replace: "true",
    describes: "a negative memory file quota was accepted",
  },
  {
    file: "packages/adapters/memory/src/memory.ts",
    find: "if (source.size > limit.bytes) {",
    replace: "if (false) {",
    describes:
      "a Blob larger than the whole memory quota was read before it was refused",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: '(request.kind === "form" || PLAIN_PATH.test(path))',
    replace: "true",
    describes: "a plain blob-util raw path was copied before every send",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: '(request.kind === "form" || PLAIN_PATH.test(path))',
    replace: "PLAIN_PATH.test(path)",
    describes: "a blob-util form part read its file from a staged copy",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "if (range !== null && size !== range.length) {",
    replace: "if (false) {",
    describes: "a blob-util range the file could not fill was sent short",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "const { size } = await sdk.fs.stat(staged);",
    replace: "const size = range?.length ?? 0;",
    describes: "an iOS asset that copied to nothing was sent as an empty body",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "if (!HTTP_URL.test(request.url)) {",
    replace: "if (false) {",
    describes:
      "a blob-util request to a URL that is not http or https was sent",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "].every(isFormPartName)",
    replace: "].every(() => true)",
    describes: "a blob-util form name that breaks a part header was sent",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: 'range === null && path.startsWith("/") ? "PROVIDER" : "SOURCE_UNREADABLE"',
    replace: '"SOURCE_UNREADABLE"',
    describes:
      "a full disk while staging a blob-util file was reported as an unreadable source",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "getStagingPath(sdk, () => clock.random())",
    replace: "getStagingPath(sdk, () => 0)",
    describes:
      "blob-util staging names ignored the transport clock's randomness",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/isFormPartName.ts",
    find: "character === '\"' ||",
    replace: "false ||",
    describes: "a blob-util form name with a quote was accepted",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/isFormPartName.ts",
    find: "code < 0x20 ||",
    replace: "false ||",
    describes: "a blob-util form name with a control character was accepted",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilFileSystem.ts",
    find: "if (!isFolderPath(directory)) {",
    replace: "if (false) {",
    describes:
      "a blob-util directory that could leave the documents folder was accepted",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/isFolderPath.ts",
    find: 'part !== ".." &&',
    replace: "true &&",
    describes: "a blob-util directory with a dot-dot part was accepted",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/isFolderPath.ts",
    find: 'part !== "" &&',
    replace: "true &&",
    describes: "a blob-util directory with an empty part was accepted",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/isFolderPath.ts",
    find: 'character === "\\\\" ||',
    replace: "false ||",
    describes: "a blob-util directory with a backslash was accepted",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/constants/blobUtil.ts",
    find: "/^[A-Za-z0-9/._-]+$/",
    replace: "/^[A-Za-z0-9/._ #?%-]+$/",
    describes:
      "a blob-util raw path iOS would read back changed was sent from where it was",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "progress(Math.min(bytesSent, formSize), formSize);",
    replace: "progress(bytesSent, totalBytes);",
    describes: "an Expo form reported progress past the file",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "if (bytes.length !== length) {",
    replace: "if (false) {",
    describes: "an Expo range the file could not fill was sent short",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "const file = getSourceFile(sdk, source.uri);",
    replace: "const file = new sdk.File(source.uri);",
    describes:
      "an Expo URI the SDK cannot make a file of was reported as a lost connection",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "return { file: getSourceFile(sdk, source.uri), staged: null };",
    replace: "return { file: new sdk.File(source.uri), staged: null };",
    describes:
      "an Expo whole-file URI the SDK cannot parse was reported as a lost connection",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "!getSourceFile(sdk, context.source.uri).exists",
    replace: "!new sdk.File(context.source.uri).exists",
    describes: "an Expo file URI the SDK cannot parse was sent",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "].every(",
    replace: "].some(",
    describes: "an Expo form with one bad name was sent",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "getBody(sdk, request, context, () => clock.random())",
    replace: "getBody(sdk, request, context, () => 0)",
    describes: "Expo staging names ignored the transport clock's randomness",
  },
  {
    file: "packages/adapters/expo/src/utils/isFileName.ts",
    find: "isFormPartName(name)",
    replace: "true",
    describes: "an Expo form file name that breaks a part header was accepted",
  },
  {
    file: "packages/adapters/expo/src/utils/isFormPartName.ts",
    find: "character === '\"' ||",
    replace: "false ||",
    describes: "an Expo form name with a quote was accepted",
  },
  {
    file: "packages/adapters/expo/src/utils/isFormPartName.ts",
    find: "code < 0x20 ||",
    replace: "false ||",
    describes: "an Expo form name with a control character was accepted",
  },
  {
    file: "packages/adapters/expo/src/expoFileSystem.ts",
    find: "if (!isFolderPath(directory)) {",
    replace: "if (false) {",
    describes:
      "an Expo directory that could leave the documents folder was accepted",
  },
  {
    file: "packages/adapters/expo/src/utils/isFolderPath.ts",
    find: 'part !== ".." &&',
    replace: "true &&",
    describes: "an Expo directory with a dot-dot part was accepted",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "return await sdk.getDirectory();",
    replace: "return sdk.getDirectory();",
    describes:
      "an OPFS root that cannot be opened was reported as a provider failure",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "cause: thrown instanceof Error ? thrown : undefined,",
    replace: "cause: undefined,",
    describes: "an OPFS root failure lost its cause",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "if (!isFolderName(directory)) {",
    replace: "if (false) {",
    describes: "an OPFS directory that is no single folder name was accepted",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "throw getLockError(thrown);",
    replace: "throw thrown;",
    describes:
      "an OPFS file locked against a new writable was reported as a provider failure",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "retryAfterRace(async () => {",
    replace: "(async () => {",
    describes: "an OPFS read that lost a race with a write failed",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "getMetadata(await retryAfterRace(() => getFile(key))),",
    replace: "getMetadata(await getFile(key)),",
    describes: "an OPFS stat during an overwrite said that the file is missing",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "const file = await retryAfterRace(() => getFile(key));",
    replace: "const file = await getFile(key);",
    describes:
      "an OPFS access during an overwrite said that the file is missing",
  },
  {
    file: "packages/adapters/opfs/src/utils/getLockError.ts",
    find: 'thrown.name === "InvalidStateError"',
    replace: "false",
    describes:
      "WebKit's InvalidStateError for a locked OPFS file was reported as a provider failure",
  },
  {
    file: "packages/adapters/opfs/src/utils/retryAfterRace.ts",
    find: "return request();",
    replace: "throw thrown;",
    describes: "an OPFS read that lost a race was not retried",
  },
  {
    file: "packages/adapters/opfs/src/utils/constants/opfs.ts",
    find: '  "NotReadableError",\n',
    replace: "",
    describes: "an OPFS NotReadableError from a replaced file was not retried",
  },
  {
    file: "packages/adapters/opfs/src/utils/constants/opfs.ts",
    find: '  "AbortError",\n',
    replace: "",
    describes: "an OPFS AbortError from a replaced file was not retried",
  },
  {
    file: "packages/adapters/opfs/src/utils/constants/opfs.ts",
    find: '  "NotFoundError",\n  "NotReadableError",',
    replace: '  "NotReadableError",',
    describes: "an OPFS NotFoundError from a replaced file was not retried",
  },
  {
    file: "packages/adapters/opfs/src/utils/isFolderName.ts",
    find: 'name !== ".." &&',
    replace: "true &&",
    describes: "an OPFS directory named dot-dot was accepted",
  },
  {
    file: "packages/adapters/opfs/src/utils/isFolderName.ts",
    find: 'character === "/" ||',
    replace: "false ||",
    describes: "an OPFS directory with a slash was accepted",
  },
  {
    file: "packages/react/src/hooks/internal/useObservable.ts",
    find: "useSyncExternalStore(observable.subscribe, observable.get, getServerSnapshot)",
    replace:
      "useSyncExternalStore((listener) => { observable.subscribe(listener); return () => {}; }, observable.get, getServerSnapshot)",
    describes: "a React hook kept its subscription after unmount",
  },
  {
    file: "packages/vue/src/composables/internal/useObservableValue.ts",
    find: "onWatcherCleanup(\n          current.subscribe(() => {\n            snapshot.value = current.get();\n          }),\n        );",
    replace:
      "current.subscribe(() => {\n            snapshot.value = current.get();\n          });",
    describes: "a Vue composable kept its subscription after unmount",
  },
  {
    file: "packages/solid/src/primitives/internal/useObservableValue.ts",
    find: "onCleanup(stop);",
    replace: "stop.name;",
    describes: "a Solid primitive kept its subscription after unmount",
  },
  {
    file: "packages/svelte/src/utilities/internal/useObservableValue.svelte.ts",
    find: "return current.subscribe(handleChange);",
    replace: "current.subscribe(handleChange);",
    describes: "a Svelte utility kept its subscription after unmount",
  },
  {
    file: "packages/solid/src/primitives/internal/useObservableValue.ts",
    find: "    setVersion((count) => count + 1);\n    onCleanup(stop);",
    replace: "    onCleanup(stop);",
    describes:
      "a Solid primitive stayed stale when an earlier effect changed the transfer before it subscribed",
  },
  {
    file: "packages/react/src/hooks/useDiagnostics.ts",
    find: "useObservable(porter.diagnostics, getServerDiagnostics)",
    replace: "useObservable(porter.diagnostics, porter.diagnostics.get)",
    describes:
      "a React server render carried another request's transfers in useDiagnostics",
  },
  {
    file: "packages/vue/src/composables/useDiagnostics.ts",
    find: "() => porter.value.diagnostics, NO_DIAGNOSTICS)",
    replace: "() => porter.value.diagnostics, porter.value.diagnostics.get())",
    describes:
      "a Vue server render carried another request's transfers in useDiagnostics",
  },
  {
    file: "packages/solid/src/primitives/useDiagnostics.ts",
    find: "() => porter().diagnostics, NO_DIAGNOSTICS)",
    replace: "() => porter().diagnostics, porter().diagnostics.get())",
    describes:
      "a Solid server render carried another request's transfers in useDiagnostics",
  },
  {
    file: "packages/svelte/src/utilities/useDiagnostics.ts",
    find: "() => porter.current.diagnostics, NO_DIAGNOSTICS)",
    replace:
      "() => porter.current.diagnostics, porter.current.diagnostics.get())",
    describes:
      "a Svelte server render carried another request's transfers in useDiagnostics",
  },
  {
    file: "packages/devtools/src/react.ts",
    find: "    [devtools],\n  );\n\n  return createElement",
    replace: "    [{}],\n  );\n\n  return createElement",
    describes: "the React devtools panel remounted on every parent re-render",
  },
  {
    file: "packages/devtools/src/solid.ts",
    find: 'document.body.appendChild(document.createElement("div"))',
    replace: 'document.createElement("div")',
    describes: "the Solid devtools panel never attached under hydration",
  },
  {
    file: "packages/devtools/src/hooks/useObservableValue.ts",
    find: "      if (isScheduled) {\n        return;\n      }\n\n      isScheduled = true;",
    replace:
      "      if (false) {\n        return;\n      }\n\n      isScheduled = true;",
    describes:
      "an open devtools panel read the snapshot once per change of a bulk queue",
  },
  {
    file: "packages/devtools/src/hooks/useObservableValue.ts",
    find: "        if (isLive) {",
    replace: "        if (true) {",
    describes:
      "a devtools snapshot update from the old Porter overwrote the new one",
  },
  {
    file: "packages/devtools/src/components/Transfers/TransferList.tsx",
    find: "props.transfers.slice(-MAX_TRANSFER_ROWS)",
    replace: "props.transfers",
    describes: "the devtools panel drew every transfer of a bulk queue",
  },
  {
    file: "packages/devtools/src/components/Timeline/TimelineRows.tsx",
    find: "timeline.filters.visibleEvents().slice(0, MAX_EVENT_ROWS)",
    replace: "timeline.filters.visibleEvents()",
    describes: "the devtools panel drew every event of a bulk queue",
  },
  {
    file: "packages/devtools/src/vue.ts",
    find: "props: { initialIsOpen: Boolean, maxEvents: Number }",
    replace: 'props: ["initialIsOpen", "maxEvents"]',
    describes: "the Vue devtools wrapper ignored the initial-is-open shorthand",
  },
  {
    file: "packages/devtools/src/hooks/useResize.ts",
    find: '  "pointercancel",\n',
    replace: "",
    describes: "a devtools resize drag went on after a pointercancel",
  },
  {
    file: "packages/devtools/src/hooks/useResize.ts",
    find: '  "lostpointercapture",\n',
    replace: "",
    describes:
      "a devtools resize drag went on after the pointer capture was lost",
  },
  {
    file: "packages/devtools/src/formatting/formatIsoTimestamp.ts",
    find: "  if (Number.isNaN(date.getTime())) {",
    replace: "  if (false) {",
    describes: "a devtools timestamp out of range threw into the host",
  },
  {
    file: "packages/devtools/src/formatting/formatEventTime.ts",
    find: "  if (Number.isNaN(date.getTime())) {",
    replace: "  if (false) {",
    describes: "a devtools event time out of range threw into the host",
  },
  {
    file: "packages/devtools/src/utils/describeEvent.ts",
    find: 'kinds[type] ?? "PORTER"',
    replace: 'kinds[type] ?? kinds["missing"]',
    describes: "a devtools event of an unknown type threw into the host",
  },
  {
    file: "packages/devtools/src/components/Devtools.tsx",
    find: "      <ErrorBoundary\n        fallback={",
    replace: "      <ErrorBoundary\n        fallbackX={",
    describes: "a devtools render failure escaped to the host",
  },
  {
    file: "packages/devtools/src/components/Devtools.tsx",
    find: "      { defer: true },",
    replace: "      { defer: false },",
    describes: "the devtools panel stored a preference before the user acted",
  },
  {
    file: "packages/devtools/src/PorterDevtools.ts",
    find: 'code: "INVALID_CONFIGURATION",\n        message:\n          "Porter devtools need an element',
    replace:
      'code: "PROVIDER",\n        message:\n          "Porter devtools need an element',
    describes:
      "mounting devtools on an element without an open shadow root threw a browser error",
  },
  {
    file: "packages/devtools/src/svelte.ts",
    find: "    devtools.setPorter(porter.current);\n",
    replace: "",
    describes:
      "the Svelte devtools attachment lost its timeline when the Porter changed",
  },
  {
    file: "packages/devtools/src/styles.ts",
    find: "--muted: #586b6f;",
    replace: "--muted: #5f7175;",
    describes: "the devtools light theme's muted text fell below 4.5:1",
  },
  {
    file: "packages/devtools/src/styles.ts",
    find: "background: var(--bg); background: color-mix(in srgb, var(--bg) 94%, transparent);",
    replace: "background: color-mix(in srgb, var(--bg) 94%, transparent);",
    describes: "a browser without color-mix got a transparent devtools panel",
  },
  {
    file: "packages/devtools/src/components/Launcher.tsx",
    find: "aria-label={formatLauncherLabel(props.unseenErrors)}",
    replace: 'aria-label="Open Porter devtools"',
    describes: "the devtools launcher hid unseen errors from its name",
  },
  {
    file: "packages/devtools/src/components/Panel/ResizeHandle.tsx",
    find: "aria-valuetext={`${props.size} pixels`}",
    replace: "",
    describes: "the devtools resize handle had no value text",
  },
  {
    file: "packages/devtools/src/components/Timeline/TimelineRows.tsx",
    find: 'role="region" ',
    replace: "",
    describes: "the devtools timeline had a label on a generic element",
  },
  {
    file: "packages/devtools/src/components/Timeline/TimelineToolbar.tsx",
    find: 'data-paused={timeline.isPaused() ? "" : undefined}',
    replace: "aria-pressed={timeline.isPaused()}",
    describes: "the devtools pause button announced its state twice",
  },
  {
    file: "packages/devtools/src/components/Timeline/CopyButton.tsx",
    find: '<span class="visually-hidden" role="status">',
    replace: '<span class="visually-hidden">',
    describes: "the devtools copy confirmation was not announced",
  },
  {
    file: "packages/devtools/src/components/Timeline/TimelineEmpty.tsx",
    find: "      search.focus();",
    replace: "      search.blur();",
    describes: "the devtools lost focus when the filters were cleared",
  },
  {
    file: "examples/server/src/createUploadServer.ts",
    find: '      request.headers["content-type"] !== grant.contentType ||\n',
    replace: "",
    describes:
      "the example server accepted a content type its grant did not bind",
  },
  {
    file: "examples/server/src/createUploadServer.ts",
    find: "    if (grant.size !== null && bytes.length !== grant.size) {",
    replace: "    if (false) {",
    describes: "the example server accepted a size its grant did not bind",
  },
  {
    file: "examples/server/src/createUploadServer.ts",
    find: "    if (configuredOrigin) {",
    replace: "    if (false) {",
    describes: "the example server built signed URLs from the Host header",
  },
  {
    file: "examples/server/src/createUploadServer.ts",
    find: "    if (grants.size >= maximumGrants) {",
    replace: "    if (false) {",
    describes: "the example server issued unbounded grants",
  },
  {
    file: "examples/server/src/createUploadServer.ts",
    find: "    if (existing === undefined && files.size >= maximumFiles) {",
    replace: "    if (false) {",
    describes: "the example server stored unbounded files",
  },
  {
    file: "examples/server/src/createUploadServer.ts",
    find: "    if (declared !== undefined && Number.parseInt(declared, 10) > fileSize) {",
    replace: "    if (false) {",
    describes:
      "the example server read a body whose declared length was over the limit",
  },
  {
    file: "examples/expo/src/utils/requestParcel.ts",
    find: "const timer = setTimeout(handleAbort, REQUEST_TIMEOUT);",
    replace: "const timer = setTimeout(handleAbort, 2_147_483_647);",
    describes: "the Expo example waited forever for a parcel request",
  },
  {
    file: "examples/expo/src/utils/requestParcel.ts",
    find: 'code: caller?.aborted ? "CANCELLED" : "NETWORK",',
    replace: 'code: "NETWORK",',
    describes: "the Expo example retried a cancelled parcel request",
  },
  {
    file: "examples/expo/src/hooks/useSharedFiles.ts",
    find: '        if (request === latest.current) {\n          setFiles({ state: "loaded", files: loaded });',
    replace:
      '        if (true) {\n          setFiles({ state: "loaded", files: loaded });',
    describes: "the Expo example showed shared files from an outdated refresh",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    this.#releaseAttempt(session);\n    release();",
    replace: "    this.#releaseAttempt(session);",
    describes: "a slot freed only after the news that its write ended",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferQueue.ts",
    find: "      if (released) {\n        return;\n      }\n",
    replace: "",
    describes:
      "a slot freed twice, so more writes ran than the concurrency allows",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    this.#phase = { kind: "SETTLED" };\n    this.#commit = null;',
    replace: '    this.#phase = { kind: "SETTLED" };',
    describes: "an ended transfer kept the file its confirmation closed over",
  },
  {
    file: "packages/adapters/expo/src/expoTransport.ts",
    find: "() => clock.random()",
    replace: "clock.random",
    describes: "an Expo upload called the clock's random without its clock",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "() => clock.random()",
    replace: "clock.random",
    describes: "a blob-util upload called the clock's random without its clock",
  },
  {
    file: "packages/core/src/utils/internal/clock/bindClock.ts",
    find: "now: () => clock.now(),",
    replace: "now: clock.now,",
    describes: "an adapter got the clock's now without its clock",
  },
  {
    file: "packages/core/src/utils/internal/clock/bindClock.ts",
    find: "monotonic: () => clock.monotonic(),",
    replace: "monotonic: clock.monotonic,",
    describes: "an adapter got the clock's monotonic without its clock",
  },
  {
    file: "packages/core/src/utils/internal/clock/bindClock.ts",
    find: "setTimer: (callback: () => void, delay: number) =>\n      clock.setTimer(callback, delay),",
    replace: "setTimer: clock.setTimer,",
    describes: "an adapter got the clock's setTimer without its clock",
  },
  {
    file: "packages/core/src/utils/internal/clock/bindClock.ts",
    find: "random: () => clock.random(),",
    replace: "random: clock.random,",
    describes: "an adapter got the clock's random without its clock",
  },
  {
    file: "packages/core/src/utils/Porter.ts",
    find: "bindClock(clock)",
    replace: "clock",
    describes: "an adapter got the application's own clock",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "isCount(reported) ? reported : this.#size;",
    replace: "isCount(reported) ? reported : null;",
    describes: "a total the source knew forgotten",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "total: total === null ? null : Math.max(total, this.#peak),",
    replace: "total,",
    describes:
      "more bytes shown as sent than there are, and taken back at the end",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "          sample.transferred === this.#reported.transferred &&",
    replace: "          false &&",
    describes: "the same progress published as a new state",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "          sample.total === this.#reported.total",
    replace: "          true",
    describes: "a new total never published",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: "    if (earlier === null) {",
    replace: "    if (true) {",
    describes: "an attempt that only confirms published its stage twice",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    if (this.#phase.kind !== "RUNNING") {\n      cancel();\n\n      return;\n    }\n',
    replace: "",
    describes: "a retry scheduled for a transfer that the clock had cancelled",
  },
  {
    file: "packages/core/src/utils/internal/transfers/TransferExecution.ts",
    find: '    if (this.#phase.kind === "DRAINING" || this.#phase.kind === "SETTLED") {\n      return;\n    }\n\n    this.#store.set(state);',
    replace: "    this.#store.set(state);",
    describes:
      "a state published after the terminal one, when reading the time ended the transfer",
  },
  {
    file: "packages/core/src/utils/internal/files/getReadResult.ts",
    find: '    throw new PorterError({ code: "SIZE_LIMIT" });',
    replace:
      '    return Object.freeze({ status: "failed", error: new PorterError({ code: "SIZE_LIMIT" }) });',
    describes: "a read refused for its size without an event",
  },
  {
    file: "packages/core/src/utils/internal/operations/PendingOperation.ts",
    find: "        this.#options.discard(value);\n",
    replace: "",
    describes: "a grant that came too late kept for ever",
  },
  {
    file: "packages/core/src/utils/internal/files/getAccessResult.ts",
    find: "    releaseGrant(release);",
    replace: "    release?.();",
    describes: "a release that failed reached whoever called it",
  },
  {
    file: "packages/core/src/utils/internal/files/releaseGrant.ts",
    find: "    Promise.resolve(release?.()).catch((error: Error) => {\n      isolate(() => {\n        throw error;\n      });\n    });",
    replace: "    release?.();",
    describes: "a release that rejected was not reported as one that throws",
  },
  {
    file: "packages/core/src/utils/internal/files/releaseGrant.ts",
    find: "        throw error;",
    replace: "",
    describes: "the error of a release that rejected was swallowed",
  },
  {
    file: "packages/core/src/mock/createTestClock.ts",
    find: "      elapsed = Math.max(elapsed, until);",
    replace: "      elapsed = until;",
    describes: "the test clock went back at the end of an advance",
  },
  {
    file: "packages/core/src/testing/testHttpTransport.ts",
    find: "            transferred <= (total ?? BYTES.length) &&",
    replace: "            true &&",
    describes: "the transport suite let progress pass its own total",
  },
  {
    file: "packages/core/src/testing/testHttpTransport.ts",
    find: "            transferred <= BYTES.length &&",
    replace: "            true &&",
    describes: "the transport suite let progress pass the body",
  },
  {
    file: "packages/vue/src/composables/internal/useObservableValue.ts",
    find: "        onWatcherCleanup(",
    replace:
      "        snapshot.value = current.get();\n        if (Date.now() > 0) { onWatcherCleanup(current.subscribe(() => { snapshot.value = current.get(); })); return; }\n        onWatcherCleanup(",
    describes: "a Vue ref left on the state that its own watcher ended",
  },
  {
    file: "packages/devtools/src/utils/EventLog.ts",
    find: "      this.#unseenErrors += 1;",
    replace: "",
    describes: "the devtools launcher never lit for an error",
  },
  {
    file: "packages/devtools/src/utils/EventLog.ts",
    find: "id > seen,",
    replace: "true,",
    describes: "errors that had been on screen counted as new",
  },
  {
    file: "packages/devtools/src/components/Devtools.tsx",
    find: '    if (panel().state === "OPEN") {\n      markSeen();\n    }',
    replace: "",
    describes: "errors on screen while the panel was taken away counted as new",
  },
  {
    file: "packages/devtools/src/utils/filterEvents.ts",
    find: "${formatEventTime(event.timestamp)} ",
    replace: "",
    describes: "the devtools search missed the time a row shows",
  },
  {
    file: "packages/adapters/expo/src/utils/writeBytes.ts",
    find: "    if (file.size !== bytes.length) {",
    replace: "    if (false) {",
    describes: "bytes that Android cut short stored or uploaded as whole",
  },
  {
    file: "packages/adapters/expo/src/utils/copySource.ts",
    find: "((size ?? 0) > 0 || file.size > 0)",
    replace: "file.size > 0",
    describes:
      "an empty copy of a file whose size only the source stated was taken",
  },
  {
    file: "packages/adapters/expo/src/utils/copySource.ts",
    find: "((size ?? 0) > 0 || file.size > 0)",
    replace: "(size ?? 0) > 0",
    describes: "an empty copy of a file that knew its size was taken",
  },
  {
    file: "packages/adapters/expo/src/utils/copySource.ts",
    find: "destination.size === 0 && ",
    replace: "",
    describes: "a whole copy refused as if it were empty",
  },
  {
    file: "packages/adapters/expo/src/utils/copySource.ts",
    find: 'file.exists ? "PROVIDER" : "SOURCE_UNREADABLE"',
    replace: '"SOURCE_UNREADABLE"',
    describes: "a full disk blamed on the source",
  },
  {
    file: "packages/adapters/expo/src/utils/getSourceFile.ts",
    find: '    throw getExpoError(error, "SOURCE_UNREADABLE");',
    replace: "    throw error;",
    describes: "a URI the Expo SDK refuses failed without its code",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/refuseUnreadable.ts",
    find: "    if (start === 0 && size === 0) {",
    replace: "    if (false) {",
    describes: "a file that iOS cannot open uploaded as an empty one",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "        if (size !== 0) {",
    replace: "        if (true) {",
    describes: "an empty file refused as unreadable",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/refuseUnreadable.ts",
    find: "    await discard(sdk, staged);",
    replace: "",
    describes: "the byte that proves a file readable left behind",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/refuseUnreadable.ts",
    find: "problem !== null && (await canStore(sdk, staged))",
    replace: "false",
    describes: "a form sent the empty part of a content URI it could not read",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/refuseUnreadable.ts",
    find: "problem !== null && (await canStore(sdk, staged))",
    replace: "problem !== null",
    describes:
      "a full device refused a blob-util upload that needs no room as unreadable",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/refuseUnreadable.ts",
    find: 'path.startsWith("/") ? 0 : 1',
    replace: "0",
    describes:
      "every content URI in a form refused, since the SDK knows no size of it",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/refuseUnreadable.ts",
    find: "    if (start === 0 && size === 0) {",
    replace: "    if (size === 0) {",
    describes: "a content URI of one byte refused as unreadable",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/utils/getSourceSize.ts",
    find: "    return source.size;",
    replace: "    return null;",
    describes: "a form's stated size not used for its progress",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "progress(Math.min(sent, size), size);",
    replace: "progress(sent, total);",
    describes: "a form's framing counted as bytes of the file",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: "headers: headers ?? {}",
    replace: "headers",
    describes: "an answer without headers called a lost connection",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilTransport.ts",
    find: '  if (typeof status !== "number") {',
    replace: "  if (false) {",
    describes: "an answer without a status taken for one",
  },
  {
    file: "packages/adapters/react-native-blob-util/src/blobUtilFileSystem.ts",
    find: "      const stat = await getStagedStat(staged);",
    replace: "      const stat = await sdk.fs.stat(staged);",
    describes: "an asset copied to nothing blamed on the store",
  },
  {
    file: "packages/adapters/firebase/src/utils/waitForUpload.ts",
    find: "clock.monotonic() - started < MINIMUM_RESEND_WAIT;",
    replace: "true;",
    describes:
      "a small Firebase upload refused by its own first copy reported as not stored",
  },
  {
    file: "packages/adapters/firebase/src/utils/waitForUpload.ts",
    find: "size > ONE_REQUEST_SIZE",
    replace: "size >= ONE_REQUEST_SIZE",
    describes: "a Firebase file of exactly one request taken for one in chunks",
  },
  {
    file: "packages/adapters/firebase/src/utils/waitForUpload.ts",
    find: "clock.monotonic() - started < MINIMUM_RESEND_WAIT;",
    replace: "false;",
    describes: "an ordinary Firebase refusal reported as perhaps stored",
  },
  {
    file: "packages/adapters/amplify/src/utils/constants/amplify.ts",
    find: "|NoSuchUpload)",
    replace: "|NoSuchUploads)",
    describes:
      "an Amplify completion that was sent twice reported as not stored",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "(multipart && mayFollowCompletion(thrown))",
    replace: "false",
    describes:
      "an Amplify upload without progress, refused after it was assembled, reported as not stored",
  },
  {
    file: "packages/adapters/supabase/src/supabase.ts",
    find: "throwUnlessMissing(await getDownloadError(answer.error))",
    replace: "throwUnlessMissing(answer.error)",
    describes: "a missing file failed with the oldest supabase-js",
  },
  {
    file: "packages/adapters/supabase/src/utils/getDownloadError.ts",
    find: "      statusCode: body?.statusCode,",
    replace: "      statusCode: undefined,",
    describes: "the status in the body of an old supabase-js download ignored",
  },
  {
    file: "packages/adapters/supabase/src/utils/getDownloadError.ts",
    find: "      code: body?.code,",
    replace: "      code: undefined,",
    describes: "the code in the body of an old supabase-js download ignored",
  },
  {
    file: "packages/adapters/opfs/src/opfs.ts",
    find: "{ metadata: await getWrittenMetadata(handle, source.size) }",
    replace: "{ metadata: getMetadata(await handle.getFile()) }",
    describes:
      "an OPFS write that closed failed because its file was removed later",
  },
  {
    file: "packages/adapters/tus/src/tus.ts",
    find: "offset <= sentFrom",
    replace: "offset < sentFrom",
    describes: "a tus server that keeps nothing sent the same chunk for ever",
  },
  {
    file: "packages/adapters/tus/src/tus.ts",
    find: '              effect("unknown");\n            }\n\n            // Asked last: whoever heard of the effect may have cancelled, and the SDK cannot abort what has not left yet.\n            throwIfCancelled(signal);',
    replace: '              effect("unknown");\n            }',
    describes: "a tus request sent after the write was cancelled",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "if (untouched && answer.status >= 400 && answer.status < 500) {",
    replace: "if (false) {",
    describes: "a refused Cloud Storage question reported as perhaps stored",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "if (untouched && answer.status >= 400 && answer.status < 500) {",
    replace: "if (answer.status >= 400 && answer.status < 500) {",
    describes:
      "a refused Cloud Storage question forgot what an earlier attempt may have stored",
  },
  {
    file: "packages/adapters/gcs/src/utils/createResumableSession.ts",
    find: "if (untouched && answer.status >= 400 && answer.status < 500) {",
    replace: "if (untouched && answer.status >= 400) {",
    describes:
      "an empty Cloud Storage file that a 5xx question had stored was stored again in a second session",
  },
  {
    file: "packages/adapters/amplify/src/amplify.ts",
    find: "(multipart && mayFollowCompletion(thrown))",
    replace: "mayFollowCompletion(thrown)",
    describes:
      "an Amplify PutObject refused without progress reported as perhaps stored",
  },
  {
    file: "packages/devtools/src/components/Devtools.tsx",
    find: '    if (panel().state === "OPEN") {\n      markSeen();\n    }',
    replace: "    markSeen();",
    describes:
      "errors nobody saw counted as seen when the closed panel was taken away",
  },
];

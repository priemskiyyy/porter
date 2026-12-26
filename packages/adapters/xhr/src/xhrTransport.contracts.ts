import { expectTypeOf } from "vitest";

import type { XMLHttpRequestLike } from "src/types/XMLHttpRequestLike";
import { xhrTransport } from "src/xhrTransport";

declare const request: XMLHttpRequest;

expectTypeOf(request).toExtend<XMLHttpRequestLike>();
expectTypeOf(xhrTransport().sources).toEqualTypeOf<
  ["bytes" | "blob", ...Array<"bytes" | "blob">]
>();

// @ts-expect-error A transport is built from a request factory, not a request.
xhrTransport({ create: request });

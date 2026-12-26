const REPLACEMENT = 0xfffd;
const BYTE_ORDER_MARK = 0xfeff;

// Arguments per String.fromCodePoint call, well below every engine's limit.
const CHUNK = 4_096;

type Pending = {
  needed: number;
  codePoint: number;
  lower: number;
  upper: number;
};

const IDLE: Pending = { needed: 0, codePoint: 0, lower: 0x80, upper: 0xbf };

// The lead byte decides how many continuation bytes follow and, for the first
// of them, which range keeps the sequence shortest and outside the surrogates.
const getLead = (byte: number): Pending | null => {
  if (byte >= 0xc2 && byte <= 0xdf) {
    return { ...IDLE, needed: 1, codePoint: byte & 0x1f };
  }

  if (byte >= 0xe0 && byte <= 0xef) {
    return {
      needed: 2,
      codePoint: byte & 0x0f,
      lower: byte === 0xe0 ? 0xa0 : 0x80,
      upper: byte === 0xed ? 0x9f : 0xbf,
    };
  }

  if (byte >= 0xf0 && byte <= 0xf4) {
    return {
      needed: 3,
      codePoint: byte & 0x07,
      lower: byte === 0xf0 ? 0x90 : 0x80,
      upper: byte === 0xf4 ? 0x8f : 0xbf,
    };
  }

  return null;
};

// The WHATWG UTF-8 decoder, as TextDecoder runs it by default: every invalid
// sequence becomes one U+FFFD, and a leading byte order mark is dropped.
export const decodeUtf8WithoutTextDecoder = (bytes: Uint8Array) => {
  const codePoints: number[] = [];
  let pending = IDLE;
  let index = 0;

  while (index < bytes.length) {
    const byte = bytes[index] ?? 0;

    if (pending.needed === 0) {
      index += 1;

      if (byte <= 0x7f) {
        codePoints.push(byte);

        continue;
      }

      const lead = getLead(byte);

      if (lead === null) {
        codePoints.push(REPLACEMENT);

        continue;
      }

      pending = lead;

      continue;
    }

    // An unexpected byte ends the sequence and is read again as a lead.
    if (byte < pending.lower || byte > pending.upper) {
      codePoints.push(REPLACEMENT);
      pending = IDLE;

      continue;
    }

    index += 1;

    const codePoint = (pending.codePoint << 6) | (byte & 0x3f);

    if (pending.needed === 1) {
      codePoints.push(codePoint);
      pending = IDLE;

      continue;
    }

    pending = {
      needed: pending.needed - 1,
      codePoint,
      lower: 0x80,
      upper: 0xbf,
    };
  }

  if (pending.needed > 0) {
    codePoints.push(REPLACEMENT);
  }

  const start = codePoints[0] === BYTE_ORDER_MARK ? 1 : 0;
  let text = "";

  for (let offset = start; offset < codePoints.length; offset += CHUNK) {
    text += String.fromCodePoint(...codePoints.slice(offset, offset + CHUNK));
  }

  return text;
};

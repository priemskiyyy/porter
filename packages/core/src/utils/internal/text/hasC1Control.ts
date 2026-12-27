// U+0080 to U+009F are control characters too. A content type may hold them, since they end no header.
export const hasC1Control = (value: string) =>
  [...value].some((character) => {
    const code = character.codePointAt(0) ?? 0;

    return code >= 0x80 && code <= 0x9f;
  });

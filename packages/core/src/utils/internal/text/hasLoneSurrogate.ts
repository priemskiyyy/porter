// Iterating by code point pairs every valid surrogate pair, so a surrogate left over is unpaired.
export const hasLoneSurrogate = (value: string) =>
  [...value].some((character) => {
    const code = character.codePointAt(0) ?? 0;

    return code >= 0xd800 && code <= 0xdfff;
  });

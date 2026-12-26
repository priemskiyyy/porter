// A part's name and file name sit in quotes on a header line that iOS writes without escaping.
export const isFormPartName = (name: string) =>
  ![...name].some((character) => {
    const code = character.codePointAt(0) ?? 0;

    return character === '"' || code < 0x20 || code === 0x7f;
  });

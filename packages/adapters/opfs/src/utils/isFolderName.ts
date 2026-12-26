// One folder at the root: a path, a backslash and a control character are no name in every browser.
export const isFolderName = (name: string) =>
  name !== "" &&
  name !== "." &&
  name !== ".." &&
  ![...name].some((character) => {
    const code = character.codePointAt(0) ?? 0;

    return (
      character === "/" || character === "\\" || code < 0x20 || code === 0x7f
    );
  });

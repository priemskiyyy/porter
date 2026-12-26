// Folders under the documents directory: no empty, `.` or `..` part, no backslash and no control character.
export const isFolderPath = (directory: string) =>
  directory.split("/").every(
    (part) =>
      part !== "" &&
      part !== "." &&
      part !== ".." &&
      ![...part].some((character) => {
        const code = character.codePointAt(0) ?? 0;

        return character === "\\" || code < 0x20 || code === 0x7f;
      }),
  );

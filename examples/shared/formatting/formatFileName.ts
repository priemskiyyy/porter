// The last segment of a key, which is the name the person gave the file.
export const formatFileName = (key: string) => key.split("/").at(-1) ?? key;

// The key's last segment, the name the file is stored under.
export const getFileName = (key: string) => key.slice(key.lastIndexOf("/") + 1);

import * as FileSystem from "expo-file-system";

/**
 * expo-file-system with every File and Directory it constructs counted, for
 * the checks that constructing a storage or a transport calls nothing.
 */
export const createCountingSdk = () => {
  let calls = 0;

  class File extends FileSystem.File {
    constructor(...uris: ConstructorParameters<typeof FileSystem.File>) {
      super(...uris);
      calls += 1;
    }
  }

  class Directory extends FileSystem.Directory {
    constructor(...uris: ConstructorParameters<typeof FileSystem.Directory>) {
      super(...uris);
      calls += 1;
    }
  }

  return { sdk: { ...FileSystem, File, Directory }, calls: () => calls };
};

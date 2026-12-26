import type { createNetworkLog } from "example-shared/backend/createNetworkLog";

/** The page's requests, newest first. */
export type NetworkLog = ReturnType<typeof createNetworkLog>;

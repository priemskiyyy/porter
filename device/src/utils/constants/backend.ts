import { PORTS } from "porter-integration/shared/endpoints";

/** Where the device backend takes the reports; the iOS simulator reaches the Mac at localhost. */
export const BACKEND_URL = `http://localhost:${PORTS.backend}`;

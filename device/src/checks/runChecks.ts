import { checkStorage } from "src/checks/checkStorage";
import { checkTransport } from "src/checks/checkTransport";
import { checkXhrForm } from "src/checks/checkXhrForm";
import type { CheckReport } from "src/types/CheckReport";

/** Runs every suite on this device, once. */
export const runChecks = async (): Promise<CheckReport[]> => [
  ...(await checkStorage()),
  ...(await checkTransport()),
  await checkXhrForm(),
];

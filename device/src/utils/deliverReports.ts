import type { CheckReport } from "src/types/CheckReport";
import { BACKEND_URL } from "src/utils/constants/backend";

// The runner on the Mac reads the reports from the backend, so nothing
// depends on driving this screen.
export const deliverReports = async (reports: CheckReport[]) => {
  try {
    const response = await fetch(`${BACKEND_URL}/device/report`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(reports),
    });

    return response.ok;
  } catch {
    return false;
  }
};

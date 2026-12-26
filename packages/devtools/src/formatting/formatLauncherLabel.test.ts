import { expect, test } from "vitest";

import { formatLauncherLabel } from "src/formatting/formatLauncherLabel";

test("the launcher is named for what it opens, and counts the errors not yet seen", () => {
  expect(formatLauncherLabel(0)).toBe("Open Porter devtools");
  expect(formatLauncherLabel(1)).toBe("Open Porter devtools, 1 new error");
  expect(formatLauncherLabel(2)).toBe("Open Porter devtools, 2 new errors");
  expect(formatLauncherLabel(1_000)).toBe(
    "Open Porter devtools, 1000 new errors",
  );
});

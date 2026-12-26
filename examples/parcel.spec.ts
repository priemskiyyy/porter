import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const WIDTHS = [375, 1280];

const open = async (page: Page, width: number) => {
  const errors: string[] = [];

  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("banner").getByText("Active", { exact: true }),
  ).toBeVisible();

  return errors;
};

const latestTransfer = (page: Page) =>
  page.getByRole("region", { name: "Latest transfer" });

const fact = (page: Page, label: string) =>
  latestTransfer(page).getByRole("listitem", { name: label });

// A sample's button reads its name, then its size.
const send = (page: Page, sample: string) =>
  page.getByRole("button", { name: new RegExp(`^${sample}`) }).click();

const hasHorizontalScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

for (const width of WIDTHS) {
  test(`sends a file to the studio without errors or horizontal scroll at ${width}px`, async ({
    page,
  }, testInfo) => {
    const errors = await open(page, width);

    await send(page, "moodboard\\.png");

    const latest = latestTransfer(page);

    await expect(latest.getByText("Done", { exact: true })).toBeVisible();
    await expect(fact(page, "Bytes sent")).toContainText("Yes");
    await expect(fact(page, "Stored by the bucket")).toContainText("Yes");
    await expect(fact(page, "Confirmed by Parcel")).toContainText("Yes");
    await expect(
      page.getByRole("list", { name: "Shared files" }),
    ).toContainText("moodboard.png");
    await expect(page.getByRole("list", { name: "Requests" })).toContainText(
      "POST /uploads/confirm",
    );
    await expect(hasHorizontalScroll(page)).resolves.toBe(false);

    await page.screenshot({
      path: testInfo.outputPath(`parcel-${width}.png`),
      fullPage: true,
    });

    expect(errors).toEqual([]);
  });
}

test("a lost answer leaves the file maybe in the bucket, and unconfirmed", async ({
  page,
}) => {
  await open(page, 1280);
  await page.getByRole("button", { name: "Lose the answer" }).click();
  await send(page, "studio-brief\\.pdf");

  const latest = latestTransfer(page);

  await expect(latest.getByText("Failed", { exact: true })).toBeVisible();
  await expect(fact(page, "Stored by the bucket")).toContainText("Maybe");
  await expect(fact(page, "Confirmed by Parcel")).toContainText("No");
  await expect(page.getByRole("list", { name: "Requests" })).toContainText(
    "Answer lost",
  );
  await expect(page.getByText("Nothing shared yet")).toBeVisible();
});

test("cancelling a slow upload halfway never claims the file is gone", async ({
  page,
}) => {
  await open(page, 1280);
  await page.getByRole("button", { name: "Slow", exact: true }).click();
  await send(page, "walkthrough\\.mp4");

  const latest = latestTransfer(page);

  await expect(latest.getByText("Sending the bytes")).toBeVisible();
  await page.getByRole("button", { name: "Cancel walkthrough.mp4" }).click();

  await expect(latest.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(fact(page, "Stored by the bucket")).toContainText("Maybe");
  await expect(page.getByRole("list", { name: "Requests" })).toContainText(
    "Aborted",
  );
});

test("the timeline tells a rate-limited upload's retry in words", async ({
  page,
}) => {
  await open(page, 1280);
  await page.getByRole("button", { name: "Rate-limit the bucket" }).click();
  await send(page, "call-notes\\.txt");

  const timeline = page.getByRole("list", { name: "Timeline events" });

  await expect(timeline).toContainText("Parcel confirmed it.", {
    timeout: 8_000,
  });
  await expect(timeline).toContainText("The bucket asked to slow down.");
  await expect(timeline).toContainText("Retry scheduled");
  await expect(
    page.getByRole("button", { name: "Rate-limit the bucket" }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("the devtools panel opens over the same Porter", async ({ page }) => {
  await open(page, 1280);
  await page.getByRole("button", { name: "Open Porter devtools" }).click();

  const storages = page
    .getByRole("complementary", { name: "Porter devtools" })
    .getByRole("navigation", { name: "Porter storages" });

  for (const storage of ["inbox", "notes"]) {
    await expect(storages).toContainText(storage);
  }
});

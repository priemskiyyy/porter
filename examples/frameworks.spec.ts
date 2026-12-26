import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const EXAMPLES = [
  { name: "Vue", url: "http://127.0.0.1:4491/" },
  { name: "Solid", url: "http://127.0.0.1:4492/" },
  { name: "Svelte", url: "http://127.0.0.1:4493/" },
];

const open = async (page: Page, url: string, width: number) => {
  const errors: string[] = [];

  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width, height: 900 });
  await page.goto(url);
  await expect(
    page.getByRole("banner").getByText("Active", { exact: true }),
  ).toBeVisible();

  return errors;
};

const latestTransfer = (page: Page) =>
  page.getByRole("region", { name: "Latest transfer" });

const upload = (page: Page, sample: string) =>
  page
    .getByRole("button", { name: new RegExp(`^Upload\\s*${sample}$`) })
    .click();

for (const { name, url } of EXAMPLES) {
  test(`${name} uploads a sample and keeps its three facts apart`, async ({
    page,
  }) => {
    const errors = await open(page, url, 1280);
    const latest = latestTransfer(page);

    await upload(page, "call-notes\\.txt");
    await expect(latest.getByText("Done", { exact: true })).toBeVisible();

    for (const fact of [
      "Bytes sent",
      "Stored by the bucket",
      "Confirmed by Parcel",
    ]) {
      await expect(latest.getByRole("listitem", { name: fact })).toContainText(
        "Yes",
      );
    }

    await expect(
      page.getByRole("list", { name: "Shared files" }),
    ).toContainText("call-notes.txt");
    expect(errors).toEqual([]);
  });

  test(`${name} fits a phone without horizontal scroll`, async ({ page }) => {
    const errors = await open(page, url, 375);

    await upload(page, "call-notes\\.txt");
    await expect(
      latestTransfer(page).getByText("Done", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      ),
    ).toBe(false);
    expect(errors).toEqual([]);
  });

  test(`${name} opens the devtools over the same Porter`, async ({ page }) => {
    await open(page, url, 1280);
    await page.getByRole("button", { name: "Open Porter devtools" }).click();

    const storages = page
      .getByRole("complementary", { name: "Porter devtools" })
      .getByRole("navigation", { name: "Porter storages" });

    for (const storage of ["inbox", "notes"]) {
      await expect(storages).toContainText(storage);
    }
  });
}

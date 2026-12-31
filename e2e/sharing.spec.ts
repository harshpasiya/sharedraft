import { expect, test } from "@playwright/test";
import {
  atList, back, changeAccess, newPerson, ready, returnTo, saved, section, shareByEmail, text, upload, watchSaves,
} from "./helpers";

test("a view-only reader can click anywhere and still go back", async ({ browser }) => {
  const owner = await newPerson(browser, "Maya Shah");
  const reader = await newPerson(browser, "Leo Martin");
  await upload(owner.page);
  await shareByEmail(owner.page, reader.email, "Can view");

  const { page } = reader;
  const saves = watchSaves(page);
  await returnTo(page); // the new document appears without reloading the page
  await section(page, "Shared with you").getByRole("link", { name: "Meeting notes" }).click();
  await expect(page.getByText("You can view it, but not edit it.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bold" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Share" })).toHaveCount(0);

  await text(page).locator("li").last().click();
  await page.keyboard.type("not allowed");
  await page.getByLabel("Document name").click();
  await page.keyboard.press("Enter");
  await expect(text(page)).not.toContainText("not allowed");
  await back(page).click();
  await atList(page);
  expect(saves).toEqual([]);
});

test("a new person joins by link, edits, and the owner sees it", async ({ browser }) => {
  const owner = await newPerson(browser, "Maya Shah");
  await upload(owner.page);
  await owner.page.getByRole("button", { name: "Share", exact: true }).click();
  await owner.page.getByLabel("Link access").selectOption("Anyone with the link can edit");
  await owner.page.getByRole("button", { name: "Copy link" }).click();
  await expect(owner.page.getByRole("button", { name: "Copied" })).toBeVisible();
  const link = await owner.page.evaluate(() => navigator.clipboard.readText());
  await owner.page.getByRole("button", { name: "Done" }).click();

  const { page } = await newPerson(browser, "Leo Martin", new URL(link).pathname);
  await ready(page);
  await text(page).locator("p").first().click();
  await page.keyboard.type("Leo was here. ");
  await saved(page);
  await returnTo(owner.page);
  await expect(text(owner.page)).toContainText("Leo was here.");
  await expect(owner.page.getByText("Updated with changes from Leo Martin.")).toBeVisible();
  await back(page).click();
  await atList(page);
  await expect(section(page, "Shared with you").getByText("Can edit")).toBeVisible();
});

test("losing edit access while typing does not lose the text", async ({ browser }) => {
  const owner = await newPerson(browser, "Maya Shah");
  const editor = await newPerson(browser, "Leo Martin");
  await upload(owner.page);
  await shareByEmail(owner.page, editor.email, "Can edit");
  await editor.page.goto(owner.page.url());
  await ready(editor.page);
  await changeAccess(owner.page, "Leo Martin", "Can view");

  const { page } = editor;
  await text(page).locator("p").first().click();
  await page.keyboard.type("My idea ");
  await page.getByRole("button", { name: "Save mine as a copy" }).click();
  await expect(page.getByLabel("Document name")).toHaveValue("Meeting notes (my copy)");
  await expect(text(page)).toContainText("My idea");
  await back(page).click();
  await atList(page);
  await expect(section(page, "Owned by you").getByText("Meeting notes (my copy)")).toBeVisible();
});

test("removed people see a message, and can go back", async ({ browser }) => {
  const owner = await newPerson(browser, "Maya Shah");
  const editor = await newPerson(browser, "Leo Martin");
  await upload(owner.page);
  await shareByEmail(owner.page, editor.email, "Can edit");
  await editor.page.goto(owner.page.url());
  await ready(editor.page);
  await changeAccess(owner.page, "Leo Martin", "Remove");

  const { page } = editor;
  await returnTo(page);
  await expect(page.getByText("You no longer have access")).toBeVisible();
  await back(page).click();
  await atList(page);
  await expect(page.getByText("Meeting notes")).toHaveCount(0);
  await page.goto(owner.page.url());
  await expect(page.getByRole("heading", { name: "You can't open this document" })).toBeVisible();
});

test("two people editing at once: the second one chooses, and can leave", async ({ browser }) => {
  const owner = await newPerson(browser, "Maya Shah");
  const editor = await newPerson(browser, "Leo Martin");
  await upload(owner.page);
  await shareByEmail(owner.page, editor.email, "Can edit");
  await editor.page.goto(owner.page.url());
  await ready(editor.page);

  await text(owner.page).locator("p").first().click();
  await owner.page.keyboard.type("From Maya. ");
  await saved(owner.page);
  const { page } = editor;
  await text(page).locator("p").first().click();
  await page.keyboard.type("From Leo. ");
  await expect(page.getByText("Maya Shah saved changes to this document while you were editing.")).toBeVisible();

  await back(page).click();
  await page.getByRole("button", { name: "Stay here" }).click();
  await page.getByRole("button", { name: "Discard mine and load the latest" }).click();
  await expect(text(page)).toContainText("From Maya.");
  await expect(text(page)).not.toContainText("From Leo.");
  await saved(page);

  await text(owner.page).locator("p").first().click();
  await owner.page.keyboard.type("Again. ");
  await saved(owner.page);
  await text(page).locator("p").first().click();
  await page.keyboard.type("Late. ");
  await expect(page.getByRole("button", { name: "Save mine as a copy" })).toBeVisible();
  await back(page).click();
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await atList(page);
});

test("sharing explains mistakes", async ({ browser }) => {
  const { page, email } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog");
  for (const [address, message] of [["nobody@example.com", "No account uses this email yet"], [email, "You already own this document"]]) {
    await dialog.getByLabel("Email address").fill(address);
    await dialog.getByRole("button", { name: "Share", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText(message);
  }
});

test("demo people can be used without signing up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Asha" }).click();
  await atList(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Ben" })).toBeVisible();
});

test("on a phone: open, go back and share", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await page.setViewportSize({ width: 375, height: 700 });
  await upload(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await back(page).click();
  await atList(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

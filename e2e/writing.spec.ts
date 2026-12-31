import { expect, test } from "@playwright/test";
import { atList, back, newPerson, ready, saved, section, text, upload, watchSaves } from "./helpers";

test("create, rename, format, leave and reopen", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await page.getByRole("button", { name: "New document" }).click();
  await ready(page);
  await page.getByLabel("Document name").fill("Weekly plan");
  await page.keyboard.press("Enter");

  await page.getByLabel("Text style").selectOption("Heading 1");
  await page.keyboard.type("Plan");
  await page.keyboard.press("Enter");
  for (const [name, word] of [["Bold", "strong"], ["Italic", "slanted"], ["Underline", "marked"]]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.keyboard.type(word);
    await page.getByRole("button", { name, exact: true }).click();
    await page.keyboard.type(" ");
  }
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("first");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Numbered list" }).click();
  await page.keyboard.type("one");
  await saved(page);

  await back(page).click();
  await atList(page);
  await section(page, "Owned by you").getByText("Weekly plan").click();
  await ready(page);
  await expect(text(page).locator("h1")).toHaveText("Plan");
  await expect(text(page).locator("strong")).toHaveText("strong");
  await expect(text(page).locator("em")).toHaveText("slanted");
  await expect(text(page).locator("u")).toHaveText("marked");
  await expect(text(page).locator("ul li")).toHaveText("first");
  await expect(text(page).locator("ol li")).toHaveText("one");
});

test("undo and redo work, and undo never empties an opened document", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await text(page).locator("p").first().click();
  await page.keyboard.type("ZZZ");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(text(page)).not.toContainText("ZZZ");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(text(page)).toContainText("ZZZ");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Control+z");
  await expect(text(page)).toContainText("Meeting notes");
});

test("reading and clicking is not an edit", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  const saves = watchSaves(page);
  await text(page).locator("li").last().click();
  await page.getByLabel("Document name").click();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  expect(saves).toEqual([]);
});

test("leaving straight after typing or renaming keeps the change", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await text(page).locator("p").first().click();
  await page.keyboard.type("Quick note ");
  await page.getByLabel("Document name").fill("Renamed");
  await back(page).click();
  await atList(page);
  await section(page, "Owned by you").getByText("Renamed").click();
  await ready(page);
  await expect(text(page)).toContainText("Quick note");
});

test("the browser's Back button shows the new name", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await page.getByLabel("Document name").fill("New name");
  await page.keyboard.press("Enter");
  await saved(page);
  await page.goBack();
  await expect(section(page, "Owned by you").getByText("New name")).toBeVisible();
});

test("Ctrl+S saves at once", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await text(page).locator("p").first().click();
  await page.keyboard.type("Now ");
  await page.keyboard.press("Control+s");
  await saved(page);
  await page.reload();
  await expect(text(page)).toContainText("Now ");
});

test("without a connection the text stays, and leaving asks first", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await page.route("**/api/documents/*", (route) => route.abort());
  await text(page).locator("p").first().click();
  await page.keyboard.type("Offline ");
  await expect(page.getByText("Could not reach the server")).toBeVisible();
  await back(page).click();
  await page.getByRole("button", { name: "Stay here" }).click();
  await page.unroute("**/api/documents/*");
  await saved(page); // it tries again by itself
  await page.reload();
  await expect(text(page)).toContainText("Offline ");
});

test("deleting asks first", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  await upload(page);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await atList(page);
  await expect(page.getByText("Meeting notes")).toHaveCount(0);
});

test("uploads explain what went wrong, and a good file still works after", async ({ browser }) => {
  const { page } = await newPerson(browser, "Maya Shah");
  const alert = page.locator("main [role=alert]");
  const files: [string, Buffer, string][] = [
    ["photo.png", Buffer.from("x"), "Choose a .txt, .md or .docx file."],
    ["empty.txt", Buffer.alloc(0), "This file is empty."],
    ["fake.docx", Buffer.from("not word"), "could not be read"],
    ["big.txt", Buffer.alloc(2 * 1024 * 1024 + 1, "a"), "up to 2 MB"],
  ];
  for (const [name, buffer, message] of files) {
    await page.setInputFiles("input[type=file]", { name, mimeType: "application/octet-stream", buffer });
    await expect(alert).toContainText(message);
  }
  await upload(page, { name: "Résumé ✓.md", mimeType: "text/markdown", buffer: Buffer.from("# नमस्ते\n\n![x](a.png) **ok**") });
  await expect(page.getByLabel("Document name")).toHaveValue("Résumé ✓");
  await expect(text(page).locator("h1")).toHaveText("नमस्ते");
  await expect(page.getByText("Not imported: images.")).toBeVisible();
});

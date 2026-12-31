import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";

export const SAMPLE = "samples/Meeting notes.docx";
const PASSWORD = "local-test-only";

/** Opens a separate browser session, like a second person on another computer. */
export async function newPerson(browser: Browser, name: string, path = "/") {
  const page = await (await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] })).newPage();
  const email = `${name.split(" ")[0].toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`;
  await page.goto(path);
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.locator("form").getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/documents**");
  return { page, email, password: PASSWORD };
}

export async function upload(page: Page, file: Parameters<Page["setInputFiles"]>[1] = SAMPLE) {
  await page.setInputFiles("input[type=file]", file);
  await page.waitForURL("**/documents/*");
  await ready(page);
}

export const ready = (page: Page) => expect(page.getByRole("button", { name: "Bold" })).toBeVisible();
export const text = (page: Page) => page.getByRole("textbox", { name: "Document text" });
export const saved = (page: Page) => expect(page.getByRole("status")).toHaveText("Saved");
export const back = (page: Page) => page.getByRole("link", { name: "Back to documents" });
export const section = (page: Page, title: string) =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: title }) });

export async function atList(page: Page) {
  await page.waitForURL("**/documents");
  await expect(page.getByRole("button", { name: "New document" })).toBeVisible();
}

export async function shareByEmail(page: Page, email: string, access: "Can edit" | "Can view") {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email address").fill(email);
  await dialog.getByLabel("Access", { exact: true }).selectOption(access);
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  await expect(dialog.getByText(email)).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
}

export async function changeAccess(page: Page, name: string, access: "Can edit" | "Can view" | "Remove") {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog");
  if (access === "Remove") {
    await dialog.getByRole("button", { name: `Remove ${name}` }).click();
    await expect(dialog.getByText(name)).toHaveCount(0);
  } else {
    const done = page.waitForResponse((r) => r.url().endsWith("/shares") && r.request().method() === "POST");
    await dialog.getByLabel(`Access for ${name}`).selectOption(access);
    await done;
  }
  await dialog.getByRole("button", { name: "Done" }).click();
}

/** Collects every save the page sends. */
export function watchSaves(page: Page) {
  const saves: string[] = [];
  page.on("request", (r) => { if (r.method() === "PATCH") saves.push(r.url()); });
  return saves;
}

/** What happens when someone returns to the window. */
export const returnTo = (page: Page) => page.evaluate(() => { window.dispatchEvent(new Event("focus")); });

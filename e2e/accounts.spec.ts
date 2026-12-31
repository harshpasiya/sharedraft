import { expect, test } from "@playwright/test";
import { atList, newPerson, text, upload } from "./helpers";

test("sign out, wrong password, sign in again", async ({ browser }) => {
  const { page, email, password } = await newPerson(browser, "Maya Shah");
  await upload(page);
  const url = page.url();
  await text(page).locator("p").first().click();
  await page.keyboard.type("Last words ");
  await page.getByRole("button", { name: "Sign out" }).click(); // saves first
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto(url);
  await page.waitForURL((u) => u.pathname === "/"); // the document is closed to visitors

  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const form = page.locator("form");
  await form.getByLabel("Email").fill(email.toUpperCase());
  await form.getByLabel("Password").fill("wrong password");
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(form.getByRole("alert")).toHaveText("The email or password is not correct.");
  await form.getByLabel("Password").fill(password);
  await form.getByRole("button", { name: "Sign in" }).click();
  await atList(page);
  await page.goto(url);
  await expect(text(page)).toContainText("Last words");
});

test("an email can only be used once", async ({ browser, page }) => {
  const { email } = await newPerson(browser, "Maya Shah");
  await page.goto("/");
  await page.getByLabel("Name").fill("Someone Else");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("local-test-only");
  await page.locator("form").getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("already uses this email");
});

test("an old or wrong link explains itself", async ({ page }) => {
  await page.goto("/join/not-a-real-link");
  await expect(page.getByRole("heading", { name: "This link doesn't work any more" })).toBeVisible();
});

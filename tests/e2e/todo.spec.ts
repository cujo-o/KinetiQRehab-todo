import { expect, test } from "@playwright/test";

function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
}

test.describe("KinetiQRehab-todo E2E", () => {
  test("redirects unauthenticated visitors from protected routes to login", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/lists/non-existent-id");
    await expect(page).toHaveURL(/\/login$/);

    const apiRes = await page.request.get("/api/lists");
    expect(apiRes.status()).toBe(401);
  });

  test("validates auth errors and supports complete account, list, item, due date, filter, clear, dark mode, and persistence flows", async ({
    page,
  }) => {
    const email = uniqueEmail("e2e");

    // 1. Login validation errors (empty fields + wrong credentials)
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Email is required.")).toBeVisible();
    await expect(page.getByText("Password is required.")).toBeVisible();

    await page.getByLabel("Email", { exact: true }).fill("nobody@example.com");
    await page.getByLabel("Password", { exact: true }).fill("WrongPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();

    // 2. Sign up flow
    await page.getByRole("link", { name: "Create one" }).click();
    await expect(page).toHaveURL(/\/signup$/);
    await page.getByLabel(/Name/).fill("Morgan");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("heading", { name: "Create your first list" })).toBeVisible();

    // 3. Create first list
    await page.getByPlaceholder("e.g. Personal, Work, Groceries").fill("Work");
    await page.getByRole("button", { name: "Create list" }).click();
    await expect(page.getByRole("heading", { name: "Work" })).toBeVisible();

    // 4. Add items (including an overdue due date)
    const tasksList = page.getByRole("list", { name: "Tasks" });
    const addInput = page.getByLabel("Add a new item");
    await addInput.fill("Ship v1 release");
    await addInput.press("Enter");
    await expect(tasksList.getByText("Ship v1 release")).toBeVisible();

    // Add an overdue task via custom date
    await addInput.fill("Submit expense report");
    await page.getByRole("button", { name: "Set due date", exact: true }).click();
    await page.getByLabel("Custom due date").fill("2025-01-10");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(tasksList.getByText("Submit expense report")).toBeVisible();
    await expect(tasksList.getByText(/Overdue ·/)).toBeVisible();

    // Verify open count = 2
    await expect(page.getByText("2 open")).toBeVisible();

    // 5. Mark one item done & verify strikethrough + open count drops to 1
    await page.getByRole("checkbox", { name: /Mark "Ship v1 release" as done/ }).click();
    await expect(page.getByText("1 open")).toBeVisible();

    // 6. Filter by Open and Done
    await page.getByRole("tab", { name: /Open/ }).click();
    await expect(tasksList.getByText("Submit expense report")).toBeVisible();
    await expect(tasksList.getByText("Ship v1 release")).toBeHidden();

    await page.getByRole("tab", { name: /Done/ }).click();
    await expect(tasksList.getByText("Ship v1 release")).toBeVisible();
    await expect(tasksList.getByText("Submit expense report")).toBeHidden();

    // 7. Clear completed
    await page.getByRole("button", { name: /Clear completed/ }).click();
    await expect(page.getByText("Nothing completed yet")).toBeVisible();

    await page.getByRole("tab", { name: /All/ }).click();
    await expect(tasksList.getByText("Submit expense report")).toBeVisible();

    // 8. Edit item inline
    await page.getByRole("button", { name: 'Edit "Submit expense report"' }).click();
    const editInput = page.getByLabel("Edit task text");
    await editInput.fill("Submit Q4 expense report");
    await editInput.press("Enter");
    await expect(tasksList.getByText("Submit Q4 expense report")).toBeVisible();

    // 9. Dark mode toggle + reload persistence (session + theme + data)
    await page.getByRole("button", { name: /Switch to dark mode/ }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("heading", { name: "Work" })).toBeVisible();
    await expect(tasksList.getByText("Submit Q4 expense report")).toBeVisible();

    // 10. Rename list
    await page.getByRole("button", { name: "Rename list" }).click();
    const renameInput = page.getByLabel("Rename list");
    await renameInput.fill("Engineering");
    await renameInput.press("Enter");
    await expect(page.getByRole("heading", { name: "Engineering" })).toBeVisible();

    // 11. Delete list with confirmation modal
    await page.getByRole("button", { name: "Delete list" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Delete list" }).click();
    await expect(page.getByRole("heading", { name: "Create your first list" })).toBeVisible();

    // 12. Log out and verify duplicate signup rejection
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/signup");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByText("An account with this email already exists.").first()
    ).toBeVisible();
  });

  test("shares a list between two users and blocks cross-user private access", async ({
    browser,
  }) => {
    const ownerEmail = uniqueEmail("owner");
    const collabEmail = uniqueEmail("collab");

    // Sign up collaborator first
    const collabCtx = await browser.newContext();
    const collabPage = await collabCtx.newPage();
    await collabPage.goto("/signup");
    await collabPage.getByLabel(/Name/).fill("Casey");
    await collabPage.getByLabel("Email", { exact: true }).fill(collabEmail);
    await collabPage.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await collabPage.getByRole("button", { name: "Create account" }).click();
    await expect(
      collabPage.getByRole("heading", { name: "Create your first list" })
    ).toBeVisible();

    // Sign up owner and create two lists: one shared, one private
    const ownerCtx = await browser.newContext();
    const ownerPage = await ownerCtx.newPage();
    await ownerPage.goto("/signup");
    await ownerPage.getByLabel(/Name/).fill("Owner");
    await ownerPage.getByLabel("Email", { exact: true }).fill(ownerEmail);
    await ownerPage.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await ownerPage.getByRole("button", { name: "Create account" }).click();

    await ownerPage.getByPlaceholder("e.g. Personal, Work, Groceries").fill("Private Vault");
    await ownerPage.getByRole("button", { name: "Create list" }).click();
    await expect(ownerPage.getByRole("heading", { name: "Private Vault" })).toBeVisible();
    const privateUrl = ownerPage.url();
    const privateListId = privateUrl.split("/lists/")[1];

    // Collaborator cannot read private list via URL or API
    const forbiddenRes = await collabPage.request.get(`/api/lists/${privateListId}`);
    expect(forbiddenRes.status()).toBe(404);

    // Owner creates Shared Project and invites collaborator as Editor
    await ownerPage.getByRole("button", { name: "New list" }).first().click();
    await ownerPage.getByLabel("New list name").fill("Shared Project");
    await ownerPage.getByLabel("New list name").press("Enter");
    await expect(ownerPage.getByRole("heading", { name: "Shared Project" })).toBeVisible();

    await ownerPage.getByLabel("Add a new item").fill("Review PR #12");
    await ownerPage.getByLabel("Add a new item").press("Enter");

    await ownerPage.getByRole("button", { name: "Share list" }).click();
    await ownerPage.getByLabel("Collaborator email").fill(collabEmail);
    await ownerPage.getByRole("dialog").getByRole("button", { name: "Share" }).click();
    await expect(ownerPage.getByRole("dialog").getByText(collabEmail)).toBeVisible();

    // Collaborator reloads, sees Shared Project under Shared with me, and checks off item
    await collabPage.reload();
    await expect(collabPage.getByText("Shared with me")).toBeVisible();
    await expect(collabPage.getByRole("heading", { name: "Shared Project" })).toBeVisible();
    await Promise.all([
      collabPage.waitForResponse(
        (res) =>
          res.url().includes("/api/items/") &&
          res.request().method() === "PATCH" &&
          res.ok()
      ),
      collabPage
        .getByRole("checkbox", { name: /Mark "Review PR #12" as done/ })
        .click(),
    ]);

    // Owner reloads and sees item marked done
    await ownerPage.reload();
    await expect(
      ownerPage.getByRole("checkbox", { name: /Mark "Review PR #12" as not done/ })
    ).toBeVisible();

    await ownerCtx.close();
    await collabCtx.close();
  });

  test("reorders items via keyboard drag-and-drop and persists order across reload", async ({
    page,
  }) => {
    const email = uniqueEmail("dnd");
    await page.goto("/signup");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await page.getByPlaceholder("e.g. Personal, Work, Groceries").fill("Order Test");
    await page.getByRole("button", { name: "Create list" }).click();
    await expect(page.getByRole("heading", { name: "Order Test" })).toBeVisible();

    const tasksList = page.getByRole("list", { name: "Tasks" });
    const addInput = page.getByLabel("Add a new item");
    await addInput.fill("Task One");
    await addInput.press("Enter");
    await expect(tasksList.getByText("Task One")).toBeVisible();

    await addInput.fill("Task Two");
    await addInput.press("Enter");
    await expect(tasksList.getByText("Task Two")).toBeVisible();

    // Newly added tasks appear at top: [Task Two, Task One]
    const taskRows = page.locator('[data-testid^="task-row-"]');
    await expect(taskRows.nth(0)).toContainText("Task Two");
    await expect(taskRows.nth(1)).toContainText("Task One");

    // Reorder Task Two down below Task One using keyboard (Space -> ArrowDown -> Space)
    const handle = page.getByRole("button", { name: 'Reorder "Task Two"' });
    await handle.focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(150);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(150);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/reorder") &&
          res.request().method() === "PATCH" &&
          res.ok()
      ),
      page.keyboard.press("Space"),
    ]);

    await expect(taskRows.nth(0)).toContainText("Task One");
    await expect(taskRows.nth(1)).toContainText("Task Two");

    // Verify order persisted on server after full reload
    await page.reload();
    await expect(taskRows.nth(0)).toContainText("Task One");
    await expect(taskRows.nth(1)).toContainText("Task Two");
  });

  test("resets password end-to-end and rejects the old password", async ({
    page,
  }) => {
    const email = uniqueEmail("reset");
    await page.goto("/signup");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("OldPassword123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByRole("heading", { name: "Create your first list" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();

    const resetLink = page.getByRole("link", { name: "Open password reset link" });
    await expect(resetLink).toBeVisible();
    await resetLink.click();

    await expect(page).toHaveURL(/\/reset-password\?token=/);
    await page.getByLabel("New password", { exact: true }).fill("NewPassword456!");
    await page.getByLabel("Confirm password", { exact: true }).fill("NewPassword456!");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText("Your password has been updated.")).toBeVisible();

    await page.getByRole("link", { name: "Sign in with new password" }).click();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill("OldPassword123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();

    await page.getByLabel("Password", { exact: true }).fill("NewPassword456!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("heading", { name: "Create your first list" })
    ).toBeVisible();
  });
});

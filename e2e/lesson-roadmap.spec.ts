import { createUser, expect, loginAndWaitForDashboard, query, test } from "./fixtures";

const LEVEL_RANK = `array_position(ARRAY['A1','A2','B1','B2'], level::text)`;

/** First lesson on the roadmap path: level first, then order. */
async function firstPathLesson(): Promise<{ id: string; title: string }> {
	const [lesson] = await query<{ id: string; title: string }>(
		`SELECT id, title FROM "Lesson" ORDER BY ${LEVEL_RANK}, "order" ASC LIMIT 1`
	);
	return lesson;
}

async function lessonCount(): Promise<number> {
	const [row] = await query<{ count: string }>('SELECT count(*) FROM "Lesson"');
	return Number(row.count);
}

function levelButton(page: import("@playwright/test").Page, level: string) {
	return page.getByRole("button", { name: new RegExp(`^Level ${level}\\b`) });
}

test("new learner sees the roadmap with A1 open and the first lesson as Sekarang", async ({
	page,
}) => {
	const user = await createUser();
	const first = await firstPathLesson();
	const total = await lessonCount();
	await loginAndWaitForDashboard(page, user.email);

	await page.goto("/lesson");

	await expect(page.getByText(`0 dari ${total} pelajaran selesai`)).toBeVisible();
	await expect(page.getByRole("link", { name: /Lanjutkan/ })).toHaveAttribute(
		"href",
		`/lesson/${first.id}`
	);
	await expect(levelButton(page, "A1")).toHaveAttribute("aria-expanded", "true");
	await expect(levelButton(page, "A2")).toHaveAttribute("aria-expanded", "false");
	await expect(page.locator("#level-A1-panel").getByRole("link").first()).toContainText(
		"Sekarang"
	);
});

test("opening and closing a level", async ({ page }) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	const b1 = levelButton(page, "B1");
	const b1Links = page.locator("#level-B1-panel").getByRole("link");

	await b1.click();
	await expect(b1).toHaveAttribute("aria-expanded", "true");
	await expect(b1Links.first()).toBeVisible();
	await expect(b1Links.first()).toHaveAttribute("href", /^\/lesson\//);

	await b1.click();
	await expect(b1).toHaveAttribute("aria-expanded", "false");
	await expect(b1Links).toHaveCount(0);
});

test("all complete shows the finished state with every level closed", async ({ page }) => {
	const user = await createUser();
	// Before the first visit, so the per-user lesson list cache is still empty.
	await query(
		`INSERT INTO "LessonCompletion" (id, "userId", "lessonId", score, "xpEarned", "completedAt", "createdAt", "updatedAt")
		 SELECT 'e2e' || md5(random()::text || id), $1, id, 100, 0, now(), now(), now() FROM "Lesson"`,
		[user.id]
	);
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	await expect(page.getByText("Semua pelajaran selesai")).toBeVisible();
	await expect(page.getByRole("link", { name: /Lanjutkan/ })).toHaveCount(0);
	for (const level of ["A1", "A2", "B1", "B2"]) {
		await expect(levelButton(page, level)).toHaveAttribute("aria-expanded", "false");
	}
});

async function firstB2Lesson(): Promise<{ id: string; title: string }> {
	const [lesson] = await query<{ id: string; title: string }>(
		`SELECT id, title FROM "Lesson" WHERE level = 'B2' ORDER BY "order" ASC LIMIT 1`
	);
	return lesson;
}

test("search button opens a dialog that finds a lesson", async ({ page }) => {
	const user = await createUser();
	const b2 = await firstB2Lesson();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	await page.getByRole("button", { name: /Cari materi/ }).click();
	const dialog = page.getByRole("dialog", { name: "Cari materi" });
	await expect(dialog).toBeVisible();
	await dialog.getByRole("textbox").fill(b2.title);
	await expect(dialog.locator(`a[href="/lesson/${b2.id}"]`)).toBeVisible();
});

test("ControlOrMeta+K toggles search without opening twice", async ({ page }) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");
	await expect(page.getByRole("button", { name: /Cari materi/ })).toBeVisible();

	const dialogs = page.getByRole("dialog");
	await page.keyboard.press("ControlOrMeta+K");
	await expect(dialogs).toHaveCount(1);

	await dialogs.getByRole("textbox").click();
	await page.keyboard.press("ControlOrMeta+K");
	await expect(dialogs).toHaveCount(0);

	await page.keyboard.press("ControlOrMeta+K");
	await expect(dialogs).toHaveCount(1);
	await page.keyboard.press("Escape");
	await expect(dialogs).toHaveCount(0);
});

test("search shows an empty message for no match", async ({ page }) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	await page.getByRole("button", { name: /Cari materi/ }).click();
	await page.getByRole("dialog").getByRole("textbox").fill("zzzz-tidak-ada");
	await expect(page.getByRole("dialog").getByText("Pelajaran tidak ditemukan")).toBeVisible();
});

test("search opens with the input focused and Tab reaches the results", async ({ page }) => {
	const user = await createUser();
	const b2 = await firstB2Lesson();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	await page.getByRole("button", { name: /Cari materi/ }).click();
	const input = page.getByRole("dialog").getByRole("textbox");
	await expect(input).toBeFocused();
	await input.fill(b2.title);
	const result = page.getByRole("dialog").locator(`a[href="/lesson/${b2.id}"]`);
	await expect(result).toBeVisible();
	await page.keyboard.press("Tab");
	await expect(result).toBeFocused();
});

// Shift/Alt+K are other shortcuts, and a held key repeats keydown: neither toggles search.
// Each check ends with a real Ctrl/Cmd+K that must open the dialog; if the ignored
// key had opened it, that press would close it instead.
test("Ctrl/Cmd+K ignores Shift or Alt combos and held-key repeats", async ({ page }) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");
	await expect(page.getByRole("button", { name: /Cari materi/ })).toBeVisible();
	const dialogs = page.getByRole("dialog");

	for (const combo of ["ControlOrMeta+Shift+K", "ControlOrMeta+Alt+K"]) {
		await page.keyboard.press(combo);
		await page.keyboard.press("ControlOrMeta+K");
		await expect(dialogs, combo).toHaveCount(1);
		await page.keyboard.press("Escape");
		await expect(dialogs).toHaveCount(0);
	}

	await page.evaluate(() =>
		window.dispatchEvent(
			new KeyboardEvent("keydown", { key: "k", ctrlKey: true, metaKey: true, repeat: true })
		)
	);
	await page.keyboard.press("ControlOrMeta+K");
	await expect(dialogs, "repeat").toHaveCount(1);
});

test("arrow keys move between search results and back to the input", async ({ page }) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	await page.getByRole("button", { name: /Cari materi/ }).click();
	const dialog = page.getByRole("dialog");
	const input = dialog.getByRole("textbox");
	await input.fill("e");
	const results = dialog.getByRole("link");
	await expect(results.nth(1)).toBeVisible();

	await page.keyboard.press("ArrowDown");
	await expect(results.nth(0)).toBeFocused();
	await page.keyboard.press("ArrowDown");
	await expect(results.nth(1)).toBeFocused();
	await page.keyboard.press("ArrowUp");
	await expect(results.nth(0)).toBeFocused();
	await page.keyboard.press("ArrowUp");
	await expect(input).toBeFocused();
});

async function rowOpacities(page: import("@playwright/test").Page, level: string) {
	return page
		.locator(`#level-${level}-panel [data-roadmap-row]`)
		.evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
}

/** Opacity the learner sees: the element's own times every ancestor's. */
function effectiveOpacity(el: Element): number {
	let value = 1;
	for (let node: Element | null = el; node; node = node.parentElement) {
		value *= Number(getComputedStyle(node).opacity);
	}
	return value;
}

test("rows are fully visible at once with reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	const heading = page.getByRole("heading", { level: 1, name: "Pelajaran" });
	await expect(heading).toBeAttached();
	expect(await heading.evaluate(effectiveOpacity)).toBe(1);

	await levelButton(page, "B1").click();
	const rows = page.locator("#level-B1-panel [data-roadmap-row]");
	await expect(rows.first()).toBeAttached();

	const opacities = await rows.evaluateAll((els) =>
		els.map((el) => {
			let value = 1;
			for (let node: Element | null = el; node; node = node.parentElement) {
				value *= Number(getComputedStyle(node).opacity);
			}
			return value;
		})
	);
	expect(opacities.length).toBeGreaterThan(0);
	expect(opacities.every((o) => o === 1)).toBe(true);
});

test("rows end fully visible with motion", async ({ page }) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);
	await page.goto("/lesson");

	await levelButton(page, "B1").click();
	await expect(page.locator("#level-B1-panel [data-roadmap-row]").first()).toBeAttached();

	await expect
		.poll(
			async () => {
				const opacities = await rowOpacities(page, "B1");
				return opacities.length > 0 && opacities.every((o) => o === "1");
			},
			{ timeout: 2000 }
		)
		.toBe(true);
});

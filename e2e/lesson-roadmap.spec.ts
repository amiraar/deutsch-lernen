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

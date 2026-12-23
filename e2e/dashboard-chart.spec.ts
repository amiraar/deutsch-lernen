import { createUser, expect, loginAndWaitForDashboard, test } from "./fixtures";

// The weekly chart's tooltip names what is counted: completed lessons.
test("weekly chart tooltip reads 'Selesai' with a pelajaran count and no hover block", async ({
	page,
}) => {
	const user = await createUser();
	await loginAndWaitForDashboard(page, user.email);

	const chart = page.locator(".recharts-wrapper");
	await expect(chart).toBeVisible();
	await chart.hover();

	const tooltip = page.locator(".recharts-tooltip-wrapper");
	await expect(tooltip).toContainText("Selesai");
	await expect(tooltip).toContainText(/\d+ pelajaran/);
	await expect(page.locator(".recharts-tooltip-cursor")).toHaveCount(0);
});

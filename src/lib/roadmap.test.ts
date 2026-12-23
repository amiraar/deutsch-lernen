import { describe, expect, it } from "vitest";

import {
	buildRoadmap,
	continueState,
	searchLessons,
	type Level,
	type RoadmapLesson,
} from "@/lib/roadmap";

function l(
	id: string,
	level: Level,
	order: number,
	isCompleted = false,
	title = `Lesson ${id}`
): RoadmapLesson {
	return { id, title, level, order, estimatedMinutes: 10, isCompleted };
}

// Mirrors the seed: orders 1-20 run A1→B2 in blocks, then 21+ add one more
// lesson per level, so a late A1 lesson has a higher order than an A2 one.
const a1 = l("a1", "A1", 1);
const a2 = l("a2", "A1", 2);
const b = l("b", "A2", 6);
const late = l("late", "A1", 21);

function statusOf(roadmap: ReturnType<typeof buildRoadmap>, id: string) {
	return roadmap.levels.flatMap((level) => level.rows).find((row) => row.id === id)?.status;
}

describe("buildRoadmap", () => {
	it("orders by level, then order", () => {
		const roadmap = buildRoadmap([b, late, a2, a1]);
		expect(roadmap.levels[0].rows.map((r) => r.id)).toEqual(["a1", "a2", "late"]);
		expect(roadmap.levels.map((level) => level.level)).toEqual(["A1", "A2", "B1", "B2"]);
	});

	it("next lesson is level first, not global order", () => {
		const roadmap = buildRoadmap([
			{ ...a1, isCompleted: true },
			{ ...a2, isCompleted: true },
			late,
			b,
		]);
		expect(roadmap.next?.id).toBe("late");
	});

	it("marks statuses", () => {
		const roadmap = buildRoadmap([
			{ ...a1, isCompleted: true },
			{ ...a2, isCompleted: true },
			late,
			b,
		]);
		expect(statusOf(roadmap, "a1")).toBe("selesai");
		expect(statusOf(roadmap, "late")).toBe("sekarang");
		expect(statusOf(roadmap, "b")).toBe("berikutnya");
	});

	it("counts per level and overall", () => {
		const roadmap = buildRoadmap([{ ...a1, isCompleted: true }, a2, b, late]);
		expect(roadmap.completed).toBe(1);
		expect(roadmap.total).toBe(4);
		expect(roadmap.percent).toBe(25);
		expect(roadmap.levels[0].completed).toBe(1);
		expect(roadmap.levels[0].total).toBe(3);
	});

	it("rounds percent to an integer", () => {
		const roadmap = buildRoadmap([{ ...a1, isCompleted: true }, a2, late]);
		expect(roadmap.percent).toBe(33);
	});

	it("handles no lessons", () => {
		const roadmap = buildRoadmap([]);
		expect(roadmap).toMatchObject({ completed: 0, total: 0, percent: 0, next: null });
		expect(roadmap.levels).toHaveLength(4);
		for (const level of roadmap.levels) {
			expect(level.total).toBe(0);
			expect(level.percent).toBe(0);
		}
	});

	it("handles everything complete", () => {
		const roadmap = buildRoadmap(
			[a1, a2, b, late].map((lesson) => ({ ...lesson, isCompleted: true }))
		);
		expect(roadmap.next).toBeNull();
		expect(roadmap.percent).toBe(100);
		const statuses = roadmap.levels.flatMap((level) => level.rows).map((row) => row.status);
		expect(statuses).not.toContain("sekarang");
	});
});

describe("searchLessons", () => {
	const rows = buildRoadmap([
		l("greet", "A1", 1, false, "Begrüßung"),
		l("sein", "A1", 2, false, "Sein (to be)"),
	]).levels.flatMap((level) => level.rows);

	it("searches titles case-insensitively after trimming", () => {
		expect(searchLessons(rows, "  BEGRÜ ").map((r) => r.title)).toEqual(["Begrüßung"]);
	});

	it("treats regex characters literally", () => {
		expect(() => searchLessons(rows, "(.*")).not.toThrow();
		expect(searchLessons(rows, "(.*")).toEqual([]);
		expect(searchLessons(rows, "(to").map((r) => r.title)).toEqual(["Sein (to be)"]);
	});

	it("returns nothing for an empty query", () => {
		expect(searchLessons(rows, "   ")).toEqual([]);
	});

	// Learners without a German keyboard type ü/ö/ä as u/o/a or ue/oe/ae, and ß as ss.
	describe("without umlauts or ß", () => {
		const german = buildRoadmap([
			l("greet", "A1", 1, false, "Begrüßung"),
			l("girl", "A1", 2, false, "Das Mädchen"),
			l("roll", "A1", 3, false, "Brötchen kaufen"),
			l("fire", "A1", 4, false, "Feuer und Wasser"),
		]).levels.flatMap((level) => level.rows);
		const titles = (query: string) => searchLessons(german, query).map((r) => r.title);

		it("matches u/o/a and ss", () => {
			expect(titles("begrussung")).toEqual(["Begrüßung"]);
			expect(titles("madchen")).toEqual(["Das Mädchen"]);
			expect(titles("brotchen")).toEqual(["Brötchen kaufen"]);
		});

		it("matches ue/oe/ae", () => {
			expect(titles("begruessung")).toEqual(["Begrüßung"]);
			expect(titles("maedchen")).toEqual(["Das Mädchen"]);
			expect(titles("broetchen")).toEqual(["Brötchen kaufen"]);
		});

		it("still finds titles that really contain ue", () => {
			expect(titles("feuer")).toEqual(["Feuer und Wasser"]);
			expect(titles("feu")).toEqual(["Feuer und Wasser"]);
		});

		// Folding "ue" must not hide plain matches that used to work.
		it("still finds text that starts inside a folded pair", () => {
			expect(titles("er und")).toEqual(["Feuer und Wasser"]);
		});
	});
});

describe("continueState", () => {
	// With no lessons at all, "all lessons done" would be false.
	it("is empty when there are no lessons", () => {
		expect(continueState(buildRoadmap([]))).toBe("empty");
	});

	it("is done when every lesson is completed", () => {
		expect(continueState(buildRoadmap([l("a", "A1", 1, true), l("b", "A1", 2, true)]))).toBe("done");
	});

	it("is next while a lesson is left", () => {
		expect(continueState(buildRoadmap([l("a", "A1", 1, true), l("b", "A1", 2)]))).toBe("next");
	});
});

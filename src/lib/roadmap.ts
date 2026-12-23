/**
 * Rules for the lesson roadmap: the order lessons are walked in, which one is
 * next, each lesson's status, progress counts, and title search.
 *
 * `order` in the database is global, not per level (the seed adds a late lesson
 * to each level after B2), so the path is level first, then `order`.
 */

export const LEVELS = ["A1", "A2", "B1", "B2"] as const;
export type Level = (typeof LEVELS)[number];

export type RoadmapLesson = {
	id: string;
	title: string;
	level: Level;
	order: number;
	estimatedMinutes: number;
	isCompleted: boolean;
};

export type LessonStatus = "selesai" | "sekarang" | "berikutnya";

export const STATUS_LABEL: Record<LessonStatus, string> = {
	selesai: "Selesai",
	sekarang: "Sekarang",
	berikutnya: "Berikutnya",
};

export type RoadmapRow = RoadmapLesson & { status: LessonStatus };

export type RoadmapLevel = {
	level: Level;
	rows: RoadmapRow[];
	completed: number;
	total: number;
	percent: number;
};

export type Roadmap = {
	levels: RoadmapLevel[];
	completed: number;
	total: number;
	percent: number;
	next: RoadmapLesson | null;
};

function percentOf(completed: number, total: number): number {
	return total === 0 ? 0 : Math.round((completed / total) * 100);
}

export function buildRoadmap(lessons: RoadmapLesson[]): Roadmap {
	const rank = (level: Level) => LEVELS.indexOf(level);
	const path = lessons
		.filter((lesson) => LEVELS.includes(lesson.level))
		.sort((a, b) => rank(a.level) - rank(b.level) || a.order - b.order);

	const next = path.find((lesson) => !lesson.isCompleted) ?? null;

	const rows: RoadmapRow[] = path.map((lesson) => ({
		...lesson,
		status: lesson.isCompleted
			? "selesai"
			: lesson.id === next?.id
				? "sekarang"
				: "berikutnya",
	}));

	const levels = LEVELS.map((level) => {
		const levelRows = rows.filter((row) => row.level === level);
		const completed = levelRows.filter((row) => row.isCompleted).length;
		return {
			level,
			rows: levelRows,
			completed,
			total: levelRows.length,
			percent: percentOf(completed, levelRows.length),
		};
	});

	const completed = rows.filter((row) => row.isCompleted).length;

	return {
		levels,
		completed,
		total: rows.length,
		percent: percentOf(completed, rows.length),
		next,
	};
}

/** What the continue card shows: the next lesson, "all done", or "no lessons yet". */
export function continueState(roadmap: Pick<Roadmap, "next" | "total">): "next" | "done" | "empty" {
	if (roadmap.next) return "next";
	return roadmap.total === 0 ? "empty" : "done";
}

/** Lower case, ß → ss, umlauts → base letter: "Begrüßung" → "begrussung". */
function plainGerman(text: string): string {
	return text
		.toLowerCase()
		.replace(/ß/g, "ss")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

/** plainGerman plus ae/oe/ue → a/o/u, so "begruessung" also becomes "begrussung". */
function foldGerman(text: string): string {
	return plainGerman(text).replace(/([aou])e/g, "$1");
}

/**
 * Case- and umlaut-insensitive substring match on titles; the query is never a
 * regex. A title matches on the plain form (every match that worked before) or
 * on the folded form (ue/oe/ae typed for ü/ö/ä).
 */
export function searchLessons(rows: RoadmapRow[], query: string): RoadmapRow[] {
	const trimmed = query.trim();
	if (!trimmed) {
		return [];
	}
	const plain = plainGerman(trimmed);
	const folded = foldGerman(trimmed);
	return rows.filter(
		(row) => plainGerman(row.title).includes(plain) || foldGerman(row.title).includes(folded)
	);
}

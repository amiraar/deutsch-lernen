"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

import { ContinueCard } from "@/components/lesson/roadmap/ContinueCard";
import { LessonSearch } from "@/components/lesson/roadmap/LessonSearch";
import { LevelSection } from "@/components/lesson/roadmap/LevelSection";
import { ProgressPanel } from "@/components/lesson/roadmap/ProgressPanel";
import { StatusLegend } from "@/components/lesson/roadmap/StatusLegend";
import { Card, PageSkeleton, Toast } from "@/components/ui";
import { useToastMessage } from "@/hooks/useToastMessage";
import { buildRoadmap, type Level, type RoadmapLesson } from "@/lib/roadmap";
import { trpc } from "@/lib/trpcClient";

export default function LessonListPage() {
	const lessonsQuery = trpc.lesson.getLessons.useQuery();
	const { toast, showToast, clearToast } = useToastMessage();
	// MotionConfig's reducedMotion only skips transforms and size; opacity
	// would still fade, so start in the final state instead.
	const reduceMotion = useReducedMotion();

	const roadmap = React.useMemo(
		() => buildRoadmap((lessonsQuery.data ?? []) as RoadmapLesson[]),
		[lessonsQuery.data]
	);

	// null until the learner toggles a level: until then only the level holding
	// the next lesson is open (none when everything is complete).
	const [toggled, setToggled] = React.useState<Set<Level> | null>(null);
	const allRows = React.useMemo(() => roadmap.levels.flatMap((level) => level.rows), [roadmap]);

	const openLevels = React.useMemo(
		() => toggled ?? new Set<Level>(roadmap.next ? [roadmap.next.level] : []),
		[toggled, roadmap.next]
	);

	const toggleLevel = (level: Level) => {
		const nextOpen = new Set(openLevels);
		if (nextOpen.has(level)) {
			nextOpen.delete(level);
		} else {
			nextOpen.add(level);
		}
		setToggled(nextOpen);
	};

	React.useEffect(() => {
		if (lessonsQuery.error) {
			showToast("Gagal memuat pelajaran. Coba lagi sebentar.", "error");
		} else {
			clearToast();
		}
	}, [clearToast, lessonsQuery.error, showToast]);

	if (lessonsQuery.isLoading) {
		return <PageSkeleton />;
	}

	if (lessonsQuery.error) {
		return (
			<div className="space-y-3">
				<Card className="text-sm text-destructive">
					Gagal memuat daftar pelajaran. Coba refresh halaman.
				</Card>
				{toast ? <Toast message={toast.message} variant={toast.variant} /> : null}
			</div>
		);
	}

	return (
		<motion.div
			initial={reduceMotion ? false : { opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.3 }}
			className="space-y-6"
		>
			<div>
				<h1 className="font-display text-3xl font-semibold text-foreground">Pelajaran</h1>
				<p className="mt-1 text-sm text-muted-foreground">
					Ikuti jalurmu dari A1 sampai B2, satu pelajaran setiap langkah.
				</p>
			</div>

			<ProgressPanel
				completed={roadmap.completed}
				total={roadmap.total}
				percent={roadmap.percent}
			/>
			<ContinueCard next={roadmap.next} total={roadmap.total} />
			<LessonSearch rows={allRows} />
			<StatusLegend />

			<div className="space-y-4">
				{roadmap.levels.map((level) => (
					<LevelSection
						key={level.level}
						level={level}
						open={openLevels.has(level.level)}
						onToggle={() => toggleLevel(level.level)}
					/>
				))}
			</div>

			{toast ? <Toast message={toast.message} variant={toast.variant} /> : null}
		</motion.div>
	);
}

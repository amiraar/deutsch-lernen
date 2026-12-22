import { BookOpen, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { Badge, EmptyState, ProgressBar } from "@/components/ui";
import type { RoadmapLevel } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

import { LessonRow } from "./LessonRow";
import { useStaggerReveal } from "./useStaggerReveal";

export function LevelSection({
	level,
	open,
	onToggle,
}: {
	level: RoadmapLevel;
	open: boolean;
	onToggle: () => void;
}) {
	const panelId = `level-${level.level}-panel`;
	const panelRef = React.useRef<HTMLDivElement>(null);
	useStaggerReveal(panelRef, open);
	// MotionConfig's reducedMotion snaps height but still fades opacity.
	const reduceMotion = useReducedMotion();

	return (
		<section className="rounded-2xl border border-border bg-card p-4 md:p-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="font-display text-xl font-semibold text-foreground">
					<button
						type="button"
						aria-expanded={open}
						aria-controls={panelId}
						onClick={onToggle}
						className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						Level {level.level}
						<ChevronDown
							size={18}
							aria-hidden="true"
							className={cn(
								"text-muted-foreground transition-transform motion-reduce:transition-none",
								open && "rotate-180"
							)}
						/>
					</button>
				</h2>
				<div className="flex items-center gap-3">
					<Badge variant={level.level}>
						{level.completed} dari {level.total} selesai
					</Badge>
					<ProgressBar
						value={level.percent}
						ariaLabel={`Progres level ${level.level}`}
						className="w-24"
					/>
				</div>
			</div>

			{/* Always rendered, so aria-controls never points at a missing id. */}
			<div id={panelId}>
				<AnimatePresence initial={false}>
					{open ? (
						<motion.div
							key="panel"
							ref={panelRef}
							initial={{ height: 0, opacity: 0 }}
							animate={{ height: "auto", opacity: 1 }}
							exit={{ height: 0, opacity: 0 }}
							transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: "easeOut" }}
							className="overflow-hidden"
						>
							<div className="pt-4">
								{level.total === 0 ? (
									<EmptyState
										icon={<BookOpen size={24} className="text-muted-foreground" />}
										title="Belum ada pelajaran"
										description="Pelajaran untuk level ini belum tersedia."
									/>
								) : (
									<ul className="space-y-2">
										{level.rows.map((row) => (
											<li key={row.id}>
												<LessonRow row={row} />
											</li>
										))}
									</ul>
								)}
							</div>
						</motion.div>
					) : null}
				</AnimatePresence>
			</div>
		</section>
	);
}

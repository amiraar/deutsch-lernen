import Link from "next/link";
import { Clock } from "lucide-react";

import type { RoadmapRow } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

import { StatusBadge } from "./StatusBadge";

export function LessonRow({ row }: { row: RoadmapRow }) {
	return (
		<Link
			href={`/lesson/${row.id}`}
			data-roadmap-row=""
			className={cn(
				"flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3 transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
				row.status === "sekarang" && "border-primary/50 bg-primary/5"
			)}
		>
			<div className="min-w-0 space-y-1">
				<p className="text-sm font-semibold text-foreground">{row.title}</p>
				<p className="flex items-center gap-1 text-xs text-muted-foreground">
					<Clock size={12} aria-hidden="true" />
					{row.estimatedMinutes} menit
				</p>
			</div>
			<StatusBadge status={row.status} className="shrink-0" />
		</Link>
	);
}

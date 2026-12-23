import Link from "next/link";
import { ArrowRight, BookOpen, PartyPopper } from "lucide-react";

import { Badge, Card } from "@/components/ui";
import { continueState, type RoadmapLesson } from "@/lib/roadmap";

export function ContinueCard({ next, total }: { next: RoadmapLesson | null; total: number }) {
	const state = continueState({ next, total });

	if (state === "empty") {
		return (
			<Card variant="colored" className="flex items-center gap-3">
				<BookOpen size={20} aria-hidden="true" className="text-muted-foreground" />
				<p className="text-sm font-semibold text-foreground">Belum ada pelajaran</p>
			</Card>
		);
	}

	if (!next) {
		return (
			<Card variant="colored" className="flex items-center gap-3">
				<PartyPopper size={20} aria-hidden="true" className="text-accent-strong" />
				<p className="text-sm font-semibold text-foreground">Semua pelajaran selesai</p>
			</Card>
		);
	}

	return (
		<Link
			href={`/lesson/${next.id}`}
			className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			<Card
				variant="elevated"
				className="flex items-center justify-between gap-4 transition group-hover:border-primary/40"
			>
				<div className="min-w-0 space-y-1">
					<p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
						Mulai dari
					</p>
					<div className="flex items-center gap-2">
						<Badge variant={next.level}>{next.level}</Badge>
						<p className="truncate font-semibold text-foreground">{next.title}</p>
					</div>
				</div>
				<span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
					Lanjutkan
					<ArrowRight size={16} aria-hidden="true" />
				</span>
			</Card>
		</Link>
	);
}

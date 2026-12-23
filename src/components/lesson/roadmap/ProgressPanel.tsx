import { Card, ProgressBar } from "@/components/ui";
import type { Roadmap } from "@/lib/roadmap";

export function ProgressPanel({
	completed,
	total,
	percent,
}: Pick<Roadmap, "completed" | "total" | "percent">) {
	return (
		<Card variant="elevated" className="space-y-3">
			<div className="flex items-baseline justify-between gap-4">
				<h2 className="font-display text-lg font-semibold text-foreground">
					Progres keseluruhan
				</h2>
				<span className="text-sm font-medium text-muted-foreground">{percent}%</span>
			</div>
			<ProgressBar value={percent} ariaLabel="Progres keseluruhan" />
			<p className="text-sm text-muted-foreground">
				{completed} dari {total} pelajaran selesai
			</p>
		</Card>
	);
}

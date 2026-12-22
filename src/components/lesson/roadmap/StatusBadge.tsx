import { CheckCircle2, Circle, PlayCircle, type LucideIcon } from "lucide-react";

import { STATUS_LABEL, type LessonStatus } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<LessonStatus, { icon: LucideIcon; className: string }> = {
	selesai: { icon: CheckCircle2, className: "text-success" },
	sekarang: { icon: PlayCircle, className: "text-primary" },
	berikutnya: { icon: Circle, className: "text-muted-foreground" },
};

/** Icon plus visible label for a lesson status, shared by rows, legend and search. */
export function StatusBadge({ status, className }: { status: LessonStatus; className?: string }) {
	const { icon: Icon, className: tone } = STATUS_STYLE[status];
	return (
		<span className={cn("inline-flex items-center gap-1 text-xs font-medium", tone, className)}>
			<Icon size={15} aria-hidden="true" />
			{STATUS_LABEL[status]}
		</span>
	);
}

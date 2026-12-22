import type { LessonStatus } from "@/lib/roadmap";

import { StatusBadge } from "./StatusBadge";

const ORDER: LessonStatus[] = ["selesai", "sekarang", "berikutnya"];

export function StatusLegend() {
	return (
		<ul aria-label="Keterangan status" className="flex flex-wrap gap-x-5 gap-y-2">
			{ORDER.map((status) => (
				<li key={status}>
					<StatusBadge status={status} />
				</li>
			))}
		</ul>
	);
}

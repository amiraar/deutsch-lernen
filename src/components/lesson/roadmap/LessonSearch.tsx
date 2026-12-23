import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";

import { Badge, Input, Modal } from "@/components/ui";
import { searchLessons, type RoadmapRow } from "@/lib/roadmap";

import { StatusBadge } from "./StatusBadge";

// The platform never changes while the page is open, so there is nothing to subscribe to.
const subscribeToNothing = () => () => {};

export function LessonSearch({ rows }: { rows: RoadmapRow[] }) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState("");
	// The server renders "Ctrl K"; the client switches to ⌘K on a Mac after hydration.
	const shortcut = React.useSyncExternalStore(
		subscribeToNothing,
		() => (navigator.platform.includes("Mac") ? "⌘K" : "Ctrl K"),
		() => "Ctrl K"
	);
	const inputRef = React.useRef<HTMLInputElement | null>(null);
	const listRef = React.useRef<HTMLUListElement | null>(null);

	// Stable, so Modal's focus effect does not re-run (and steal focus) on every keystroke.
	const close = React.useCallback(() => {
		setOpen(false);
		setQuery("");
	}, []);

	const openRef = React.useRef(open);
	React.useEffect(() => {
		openRef.current = open;
	}, [open]);

	React.useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			// Shift/Alt+K belong to other shortcuts; a held key repeats keydown.
			const isShortcut =
				(event.metaKey || event.ctrlKey) &&
				!event.shiftKey &&
				!event.altKey &&
				!event.repeat &&
				event.key.toLowerCase() === "k";
			if (isShortcut) {
				event.preventDefault();
				if (openRef.current) {
					close();
				} else {
					setOpen(true);
				}
			}
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [close]);

	// Runs after Modal's own effect (parents' effects run after their children's),
	// so the input, not the close button, ends up focused.
	React.useEffect(() => {
		if (open) {
			inputRef.current?.focus();
		}
	}, [open]);

	// ArrowDown/ArrowUp walk from the input through the results; ArrowUp on the
	// first result returns to the input. Tab keeps working as before.
	function handleArrowKeys(event: React.KeyboardEvent<HTMLDivElement>) {
		if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
		const links = Array.from(listRef.current?.querySelectorAll("a") ?? []);
		if (links.length === 0) return;
		const current = links.indexOf(document.activeElement as HTMLAnchorElement);
		event.preventDefault();
		if (event.key === "ArrowDown") {
			links[Math.min(current + 1, links.length - 1)]?.focus();
		} else if (current <= 0) {
			inputRef.current?.focus();
		} else {
			links[current - 1]?.focus();
		}
	}

	const results = searchLessons(rows, query);
	const hasQuery = query.trim().length > 0;

	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="flex w-full items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-muted-foreground transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<Search size={15} aria-hidden="true" />
				<span className="flex-1 text-left">Cari materi</span>
				<kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-xs">
					{shortcut}
				</kbd>
			</button>

			<Modal isOpen={open} onClose={close} title="Cari materi">
				<div onKeyDown={handleArrowKeys}>
					<Input
						ref={inputRef}
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Cari pelajaran..."
						aria-label="Cari pelajaran"
					/>
					{hasQuery && results.length === 0 ? (
						<p className="mt-4 text-sm text-muted-foreground">Pelajaran tidak ditemukan</p>
					) : null}
					{results.length > 0 ? (
						<ul ref={listRef} className="mt-4 max-h-80 space-y-1 overflow-y-auto">
							{results.map((row) => (
								<li key={row.id}>
									<Link
										href={`/lesson/${row.id}`}
										onClick={close}
										className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									>
										<span className="flex min-w-0 items-center gap-2">
											<Badge variant={row.level}>{row.level}</Badge>
											<span className="truncate text-sm font-medium text-foreground">
												{row.title}
											</span>
										</span>
										<StatusBadge status={row.status} className="shrink-0" />
									</Link>
								</li>
							))}
						</ul>
					) : null}
				</div>
			</Modal>
		</>
	);
}

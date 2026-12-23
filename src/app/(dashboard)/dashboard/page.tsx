"use client";

import * as React from "react";
import Link from "next/link";
import { Flame, Trophy, BookOpen, Layers, ArrowRight, Clock } from "lucide-react";
import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts";

import { signOut } from "next-auth/react";

import { Badge, Button, Card, EmptyState, ProgressBar, Toast } from "@/components/ui";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	type ChartConfig,
} from "@/components/ui/chart";
import { useToastMessage } from "@/hooks/useToastMessage";
import { trpc } from "@/lib/trpcClient";
import { DAILY_LESSON_GOAL, XP_THRESHOLDS, LEVEL_LABELS } from "@/constants";
import type { Level } from "@/types";
import type { AppRouter } from "@/server/root";
import type { inferRouterOutputs } from "@trpc/server";

type RouterOutputs = inferRouterOutputs<AppRouter>;
type RecentLesson = RouterOutputs["progress"]["getRecentActivity"]["lessons"][number];

const LEVEL_ORDER: Level[] = ["A1", "A2", "B1", "B2"];

/** Today's bar stands out in the accent colour; earlier days are a faint primary. */
function barFill(isToday: boolean): string {
	return isToday
		? "var(--color-accent)"
		: "color-mix(in srgb, var(--color-primary) 30%, transparent)";
}

const chartConfig = {
	count: { label: "Selesai", color: "var(--color-primary)" },
} satisfies ChartConfig;

function getXpProgressToNextLevel(xp: number, level: Level): number {
	const levelIndex = LEVEL_ORDER.indexOf(level);

	// B2 is max level
	if (levelIndex === LEVEL_ORDER.length - 1) {
		return 100;
	}

	const currentFloor = XP_THRESHOLDS[level];
	const nextLevel = LEVEL_ORDER[levelIndex + 1] as Level;
	const nextFloor = XP_THRESHOLDS[nextLevel];
	const range = nextFloor - currentFloor;

	if (range <= 0) return 100;

	return Math.min(100, Math.round(((xp - currentFloor) / range) * 100));
}

function getNextLevelXp(level: Level): number {
	const levelIndex = LEVEL_ORDER.indexOf(level);
	if (levelIndex === LEVEL_ORDER.length - 1) return XP_THRESHOLDS[level];
	const nextLevel = LEVEL_ORDER[levelIndex + 1] as Level;
	return XP_THRESHOLDS[nextLevel];
}

function getGreeting(): { german: string; indonesian: string } {
	const hour = new Date().getHours();
	if (hour < 12) return { german: "Guten Morgen", indonesian: "Selamat pagi" };
	if (hour < 17) return { german: "Guten Tag", indonesian: "Selamat siang" };
	return { german: "Guten Abend", indonesian: "Selamat malam" };
}

function StatCardSkeleton() {
	return (
		<Card variant="elevated" className="flex items-center gap-4">
			<div className="h-11 w-11 animate-pulse rounded-xl bg-muted" />
			<div className="space-y-2">
				<div className="h-6 w-16 animate-pulse rounded bg-muted" />
				<div className="h-3 w-24 animate-pulse rounded bg-muted" />
			</div>
		</Card>
	);
}

export default function DashboardPage() {
	const statsQuery = trpc.progress.getUserStats.useQuery();
	const activityQuery = trpc.progress.getRecentActivity.useQuery();
	const lessonsQuery = trpc.lesson.getLessons.useQuery();
	const dueCardsQuery = trpc.flashcard.getDueCards.useQuery();
	const { toast, showToast, clearToast } = useToastMessage();

	React.useEffect(() => {
		if (statsQuery.error?.data?.code === "UNAUTHORIZED") {
			void signOut({ callbackUrl: "/login" });
			return;
		}
		if (statsQuery.error) {
			showToast("Gagal memuat statistik. Coba lagi sebentar.", "error");
			return;
		}
		if (lessonsQuery.error) {
			showToast("Gagal memuat daftar pelajaran. Coba lagi sebentar.", "error");
			return;
		}
		clearToast();
	}, [clearToast, lessonsQuery.error, showToast, statsQuery.error]);

	const greeting = getGreeting();
	const stats = statsQuery.data;
	const streakDays = stats?.streakDays ?? 0;
	const xp = stats?.xp ?? 0;
	const level = (stats?.level ?? "A1") as Level;
	const xpProgress = getXpProgressToNextLevel(xp, level);
	const nextLevelXp = getNextLevelXp(level);

	const completedToday = activityQuery.data?.lessons?.filter((l: RecentLesson) => {
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		return new Date(l.completedAt) >= today;
	}).length ?? 0;

	const nextLesson = lessonsQuery.data?.find((l: { isCompleted: boolean }) => !l.isCompleted);
	const dueCount = dueCardsQuery.data?.length ?? 0;

	const DAY_LABELS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
	const weeklyActivity = React.useMemo(() => {
		return Array.from({ length: 7 }, (_, i) => {
			const date = new Date();
			date.setHours(0, 0, 0, 0);
			date.setDate(date.getDate() - (6 - i));
			const next = new Date(date);
			next.setDate(next.getDate() + 1);
			const count =
				activityQuery.data?.lessons?.filter((l: RecentLesson) => {
					const d = new Date(l.completedAt);
					return d >= date && d < next;
				}).length ?? 0;
			return { day: DAY_LABELS[date.getDay()]!, count, isToday: i === 6 };
		});
	}, [activityQuery.data]);

	const levelCompletion = React.useMemo(() => {
		if (!lessonsQuery.data) return [];
		return LEVEL_ORDER.map((lvl) => {
			const all = lessonsQuery.data.filter(
				(l: { level: string }) => l.level === lvl
			);
			const done = (all as { isCompleted: boolean }[]).filter(
				(l) => l.isCompleted
			).length;
			return {
				level: lvl,
				completed: done,
				total: all.length,
				pct: all.length > 0 ? Math.round((done / all.length) * 100) : 0,
			};
		});
	}, [lessonsQuery.data]);

	return (
		<div className="space-y-8">
			{/* Greeting */}
			<div>
				<h1 className="font-display text-3xl font-semibold text-foreground">
					{greeting.german}! 👋
				</h1>
				<p className="mt-1 text-sm text-muted-foreground">
					{greeting.indonesian}.{" "}
					{streakDays > 0
						? `Kamu sudah belajar ${streakDays} hari berturut-turut. Pertahankan!`
						: "Mulai belajar hari ini untuk membangun streak-mu!"}
				</p>
			</div>

			{/* Stats cards */}
			{statsQuery.error ? (
				<Card variant="elevated" className="border-destructive/30 text-destructive">
					Gagal memuat statistik. Coba refresh halaman.
				</Card>
			) : statsQuery.isLoading ? (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<StatCardSkeleton />
					<StatCardSkeleton />
					<StatCardSkeleton />
					<StatCardSkeleton />
				</div>
			) : (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<Card variant="elevated" className="flex items-center gap-4">
						<div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-accent/10">
							<Flame size={22} className="text-accent-strong" />
						</div>
						<div>
							<p className="text-2xl font-bold text-foreground">{streakDays}</p>
							<p className="text-xs text-muted-foreground">Hari Streak</p>
						</div>
					</Card>

					<Card variant="elevated" className="flex items-center gap-4">
						<div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-level-b1/10">
							<Trophy size={22} className="text-level-b1" />
						</div>
						<div>
							<p className="text-2xl font-bold text-foreground">{xp}</p>
							<p className="text-xs text-muted-foreground">Total XP</p>
						</div>
					</Card>

					<Card variant="elevated" className="flex items-center gap-4">
						<div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-level-a1/10">
							<BookOpen size={22} className="text-level-a1" />
						</div>
						<div>
							<p className="text-2xl font-bold text-foreground">{stats?.lessonsCompleted ?? 0}</p>
							<p className="text-xs text-muted-foreground">Pelajaran Selesai</p>
						</div>
					</Card>

					<Card variant="elevated" className="flex items-center gap-4">
						<div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-level-a2/10">
							<Layers size={22} className="text-level-a2" />
						</div>
						<div>
							<p className="text-2xl font-bold text-foreground">{dueCount}</p>
							<p className="text-xs text-muted-foreground">Kartu Siap Review</p>
						</div>
					</Card>
				</div>
			)}

			{/* Main content grid */}
			<div className="grid gap-6 lg:grid-cols-3">
				<div className="space-y-6 lg:col-span-2">
					{/* Daily goal */}
					<Card variant="elevated">
						<div className="mb-3 flex items-center justify-between">
							<h3 className="text-sm font-semibold text-foreground">Target Harian</h3>
							<span className="text-xs text-muted-foreground">
								{completedToday}/{DAILY_LESSON_GOAL} pelajaran
							</span>
						</div>
						<ProgressBar
							value={(completedToday / DAILY_LESSON_GOAL) * 100}
							ariaLabel="Target pelajaran hari ini"
							showPercent
						/>
					</Card>

					{/* Level XP progress */}
					<Card variant="elevated">
						<div className="mb-3 flex items-center justify-between">
							<div className="flex items-center gap-2">
								<h3 className="text-sm font-semibold text-foreground">Level Saat Ini</h3>
								<Badge variant={level}>{level}</Badge>
							</div>
							<span className="text-xs text-muted-foreground">
								{LEVEL_LABELS[level]}
							</span>
						</div>
						<ProgressBar
							value={xpProgress}
							label={`${xp} / ${nextLevelXp} XP`}
							showPercent
						/>
					</Card>

					{/* Continue lesson */}
					<Card variant="elevated" className="space-y-4">
						<h3 className="text-sm font-semibold text-foreground">Lanjutkan Belajar</h3>
						{lessonsQuery.isLoading ? (
							<div className="space-y-3">
								<div className="h-5 w-48 animate-pulse rounded bg-muted" />
								<div className="h-3 w-24 animate-pulse rounded bg-muted" />
							</div>
						) : nextLesson ? (
							<div className="flex items-center justify-between gap-4">
								<div className="space-y-1">
									<div className="flex items-center gap-2">
										<Badge variant={nextLesson.level as Level}>{nextLesson.level}</Badge>
										<span className="text-sm font-medium text-foreground">
											{nextLesson.title}
										</span>
									</div>
									<div className="flex items-center gap-1 text-xs text-muted-foreground">
										<Clock size={12} />
										{nextLesson.estimatedMinutes} menit
									</div>
								</div>
								<Link href={`/lesson/${nextLesson.id}`}>
									<Button size="sm" rightIcon={<ArrowRight size={14} />}>
										Mulai
									</Button>
								</Link>
							</div>
						) : (
							<EmptyState
								icon={<Trophy size={24} className="text-accent" />}
								title="Semua pelajaran selesai!"
								description="Kamu sudah menuntaskan semua pelajaran. Saatnya review atau lanjut besok."
							/>
						)}
					</Card>

					{dueCount > 0 ? (
						<Card className="border-accent/30 bg-accent/5">
							<div className="flex items-center justify-between">
								<div>
									<p className="text-sm font-semibold text-accent-strong">
										{dueCount} kartu siap direview
									</p>
									<p className="text-xs text-muted-foreground">Jangan biarkan kata-kata terlupakan!</p>
								</div>
								<Link href="/flashcards">
									<Button size="sm" variant="secondary" rightIcon={<ArrowRight size={14} />}>
										Review
									</Button>
								</Link>
							</div>
						</Card>
					) : null}

					{/* Weekly activity chart */}
					<Card variant="elevated" className="space-y-3">
						<h3 className="text-sm font-semibold text-foreground">
							Aktivitas 7 Hari Terakhir
						</h3>
						{activityQuery.isLoading ? (
							<div className="h-32 animate-pulse rounded bg-muted" />
						) : (
							<ChartContainer config={chartConfig} className="h-[120px] w-full">
								<BarChart data={weeklyActivity} barSize={24}>
									<XAxis
										dataKey="day"
										tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
										axisLine={false}
										tickLine={false}
									/>
									<YAxis hide allowDecimals={false} />
									<ChartTooltip
										cursor={false}
										content={
											<ChartTooltipContent
												formatter={(value, _name, item) => (
													<div className="flex w-full items-center gap-2">
														<div
															className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
															style={{ background: barFill(item.payload?.isToday === true) }}
														/>
														<div className="flex flex-1 items-center justify-between gap-2 leading-none">
															<span className="text-muted-foreground">Selesai</span>
															<span className="font-mono font-medium text-foreground tabular-nums">
																{`${value} pelajaran`}
															</span>
														</div>
													</div>
												)}
											/>
										}
									/>
									<Bar dataKey="count" radius={[4, 4, 0, 0]}>
										{weeklyActivity.map((entry) => (
											<Cell
												key={entry.day}
												fill={barFill(entry.isToday)}
											/>
										))}
									</Bar>
								</BarChart>
							</ChartContainer>
						)}
					</Card>
				</div>

				{/* Right sidebar */}
			<div className="space-y-6">
				{/* Level completion */}
				<Card variant="elevated" className="space-y-4">
					<h3 className="text-sm font-semibold text-foreground">
						Progress per Level
					</h3>
					<div className="space-y-3">
						{levelCompletion.map(({ level: lvl, completed, total, pct }) => (
							<div key={lvl} className="space-y-1">
								<div className="flex items-center justify-between text-xs">
									<div className="flex items-center gap-1.5">
										<Badge variant={lvl}>{lvl}</Badge>
										<span className="text-muted-foreground">
											{completed}/{total}
										</span>
									</div>
									<span className="font-medium text-foreground">{pct}%</span>
								</div>
								<ProgressBar value={pct} ariaLabel={`Pelajaran ${lvl} selesai`} />
							</div>
						))}
						{!lessonsQuery.data ? (
							<div className="space-y-3">
								{[1, 2, 3, 4].map((i) => (
									<div key={i} className="h-6 animate-pulse rounded bg-muted" />
								))}
							</div>
						) : null}
					</div>
				</Card>

				{/* Recent activity */}
				<Card variant="elevated" className="h-fit space-y-4">
					<h3 className="text-sm font-semibold text-foreground">Aktivitas Terbaru</h3>
					<ul className="space-y-3">
						{activityQuery.data?.lessons?.slice(0, 6).map((item, index) => (
							<li key={item.id ?? index} className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<div className="h-2 w-2 flex-shrink-0 rounded-full bg-accent" />
									<span className="text-xs text-muted-foreground">Pelajaran selesai</span>
								</div>
								<div className="flex items-center gap-2">
									<span className="text-xs font-medium text-foreground">Skor {item.score}</span>
									<span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-strong">
										+{item.xpEarned} XP
									</span>
								</div>
							</li>
						))}
						{!activityQuery.data?.lessons?.length ? (
							<li className="text-xs text-muted-foreground">Belum ada aktivitas minggu ini.</li>
						) : null}
					</ul>
				</Card>
			</div>
		</div>
			{toast ? (
				<Toast message={toast.message} variant={toast.variant} />
			) : null}
		</div>
	);
}
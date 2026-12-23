# Lesson Roadmap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/lesson` into a guided A1–B2 roadmap (progress panel, "Lanjutkan" card, collapsible levels, status labels, ⌘K search) with Motion and Anime.js animation, and move the dashboard chart onto shadcn's chart component.

**Architecture:** All roadmap rules (ordering, next lesson, statuses, counts, search) live in one pure module, `src/lib/roadmap.ts`, unit-tested with Vitest. The page and small presentational components in `src/components/lesson/roadmap/` render its output. Motion handles section open/close, progress fills and the page entrance. Anime.js handles one staggered row reveal. `MotionConfig reducedMotion="user"` in the dashboard layout, plus an Anime.js scope media query, honour the OS reduced-motion setting.

**Tech Stack:** Next.js 16 (App Router, client components), React 19, Tailwind v4 tokens in `src/app/globals.css`, tRPC, `motion` 15.x (`motion/react`), `animejs` 5.x, Recharts 3.x + shadcn `chart.tsx`, Vitest 5, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-lesson-roadmap-design.md`

## Global Constraints

- No API, database or seed change. Levels are `A1`, `A2`, `B1`, `B2` only (`LevelEnum`).
- No change to the colour values in `src/app/globals.css`. No `shadcn init`, no `components.json`.
- Copy is Indonesian. Status labels are exactly `Selesai`, `Sekarang`, `Berikutnya`.
- Next lesson = first incomplete lesson sorted by level (A1 < A2 < B1 < B2), then by `order`.
- Each lesson row is one link (`/lesson/{id}`) whose accessible name contains the title and the status label.
- With the OS set to reduce motion, no Motion or Anime.js animation runs, and content renders in its final state.
- `e2e/lesson.spec.ts`, `e2e/a11y.spec.ts` and `e2e/responsive.spec.ts` must pass unchanged.
- AGENTS.md: before writing Next code, read `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`.

**Verified APIs (installed or registry versions, 2026-12-22). Use these, nothing else:**
- `motion/react` (motion 15.0.3, re-exports framer-motion 15.0.3): `motion`, `AnimatePresence`, `MotionConfig({ reducedMotion?: "always" | "never" | "user", children })`, `useReducedMotion(): boolean | null`. Exit animations run only inside `AnimatePresence`.
- `animejs` 5.1.0: `animate(targets, params)`, `stagger(val: number, params?)`, `createScope(params?: { root?, defaults?, mediaQueries?: Record<string, string> })`. A `Scope` has `.add(cb)`, `.revert()` and `.matches: Record<string, boolean>`.
- shadcn chart: registry `https://ui.shadcn.com/r/styles/new-york-v4/chart.json`, one file, deps `recharts@3.8.0`, `lucide-react`, `cn`. Exports `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartStyle` and type `ChartConfig`.
- Playwright: `page.emulateMedia({ reducedMotion: "reduce" })`, key name `ControlOrMeta`.

## Review Focus

1. **Search text with regex characters or extra spaces** (`(`, `.*`, `  sein  `): matched literally after trimming, never crashes. Test in Task 1.
2. **No lessons at all:** progress is `0` (not `NaN`), there is no next lesson, and every level shows its empty state. Test in Task 1.
3. **Every lesson complete:** percent is `100`, there's no next lesson, the card says all lessons are done, and every level starts closed. Tests in Tasks 1 and 3.
4. **⌘K / Ctrl K while the search box already has focus, or pressed twice:** it toggles cleanly (one dialog, never two), and the browser's own Ctrl K shortcut doesn't fire. Test in Task 4.
5. **Reduced motion:** rows of an opened level are visible at full opacity right away, never stuck at the animation's start state. Test in Task 5.

---

### Task 1: Roadmap rules module

**Files:**
- Create: `src/lib/roadmap.ts`
- Test: `src/lib/roadmap.test.ts`

**Interfaces:**
- Produces:
  - `export const LEVELS = ["A1", "A2", "B1", "B2"] as const;` and `export type Level = (typeof LEVELS)[number];`
  - `export type RoadmapLesson = { id: string; title: string; level: Level; order: number; estimatedMinutes: number; isCompleted: boolean };`
  - `export type LessonStatus = "selesai" | "sekarang" | "berikutnya";`
  - `export const STATUS_LABEL: Record<LessonStatus, string>`, which is `{ selesai: "Selesai", sekarang: "Sekarang", berikutnya: "Berikutnya" }`
  - `export type RoadmapRow = RoadmapLesson & { status: LessonStatus };`
  - `export type RoadmapLevel = { level: Level; rows: RoadmapRow[]; completed: number; total: number; percent: number };`
  - `export type Roadmap = { levels: RoadmapLevel[]; completed: number; total: number; percent: number; next: RoadmapLesson | null };`
  - `export function buildRoadmap(lessons: RoadmapLesson[]): Roadmap`
  - `export function searchLessons(rows: RoadmapRow[], query: string): RoadmapRow[]`

- [ ] **Step 1: Write the failing tests** in `src/lib/roadmap.test.ts` (Vitest, `describe`/`it`/`expect` as in `src/lib/srs.test.ts`). Use the seed's real shape: a fixture `l(id, level, order, isCompleted)` with lessons `a1(A1,1) a2(A1,2) b(A2,6) late(A1,21)`.
  - `it("orders by level, then order")`: `buildRoadmap([b, late, a2, a1]).levels[0].rows.map(r => r.id)` equals `["a1", "a2", "late"]`, and `levels.map(l => l.level)` equals `["A1","A2","B1","B2"]`.
  - `it("next lesson is level first, not global order")`: with `a1`, `a2` complete and `late`, `b` incomplete, `next.id === "late"`.
  - `it("marks statuses")`: in that case, statuses are `a1: "selesai"`, `late: "sekarang"`, `b: "berikutnya"`.
  - `it("counts per level and overall")`: with `a1` complete out of 4, `completed === 1`, `total === 4`, `percent === 25`, and A1's `completed/total` is `1/3`.
  - `it("rounds percent to an integer")`: 1 of 3 complete gives `33`.
  - `it("handles no lessons")`: `buildRoadmap([])` gives `{ completed: 0, total: 0, percent: 0, next: null }`, 4 levels, each with `total 0, percent 0`.
  - `it("handles everything complete")`: `next === null`, `percent === 100`, no row has status `"sekarang"`.
  - `it("searches titles case-insensitively after trimming")`: `searchLessons(rows, "  BEGRÜ ")` finds the title `"Begrüßung"`.
  - `it("treats regex characters literally")`: `searchLessons(rows, "(.*")` returns `[]` and does not throw. The title `"Sein (to be)"` is found by `"(to"`.
  - `it("returns nothing for an empty query")`: `searchLessons(rows, "   ")` returns `[]`.

- [ ] **Step 2: Run the tests to verify they fail**
  Run: `npm test -- src/lib/roadmap.test.ts`
  Expected: FAIL, "Failed to resolve import "./roadmap"" (or similar: module not found).

- [ ] **Step 3: Implement `buildRoadmap` and `searchLessons` in `src/lib/roadmap.ts`.** No React or project imports. Ignore lessons whose `level` is not in `LEVELS`. Percent is `total === 0 ? 0 : Math.round((completed / total) * 100)`. Search uses `String.prototype.includes` on lowercased, trimmed text (no `RegExp`).

- [ ] **Step 4: Run the tests to verify they pass**
  Run: `npm test -- src/lib/roadmap.test.ts`
  Expected: PASS, 10 tests.

- [ ] **Step 5: Commit**
  `git add src/lib/roadmap.ts src/lib/roadmap.test.ts && git commit -m "feat(lesson): pure roadmap rules for ordering, next lesson and status"`

---

### Task 2: Motion setup (dependencies, reduced motion, progress fill)

**Files:**
- Modify: `package.json`, `package-lock.json` (via npm)
- Modify: `src/app/(dashboard)/layout.tsx`
- Modify: `src/components/ui/ProgressBar.tsx`

**Interfaces:**
- Produces: every page under `src/app/(dashboard)/` renders inside `<MotionConfig reducedMotion="user">`. `ProgressBar` keeps its props (`value, label?, ariaLabel?, showPercent?, className?`) and its `role="progressbar"` element with the same aria attributes.

- [ ] **Step 1: Swap dependencies**
  Run: `npm uninstall framer-motion && npm install motion@^15.0.3 animejs@^5.1.0`
  Expected: `npm ls motion animejs framer-motion` shows `motion@15.x`, `animejs@5.x`, and `framer-motion@15.0.3` only under `motion`. `grep -rn "framer-motion" src` prints nothing.

- [ ] **Step 2: Wrap the layout's rendered tree** in `src/app/(dashboard)/layout.tsx` with `<MotionConfig reducedMotion="user">` from `motion/react`. The file already starts with `"use client"`.

- [ ] **Step 3: Animate the fill in `ProgressBar`.** Make the `role="progressbar"` element a `motion.div` with `initial={{ width: 0 }}`, `animate={{ width: \`${clampedValue}%\` }}` and `transition={{ duration: 0.6, ease: "easeOut" }}`. Remove `transition-all duration-500` from its classes so CSS and Motion don't both animate width. Keep every aria attribute as it is.

- [ ] **Step 4: Verify**
  Run: `npx tsc --noEmit && npm run lint && npm test`
  Expected: tsc exit 0, ESLint `0 errors`, all Vitest files pass.

- [ ] **Step 5: Commit**
  `git add package.json package-lock.json "src/app/(dashboard)/layout.tsx" src/components/ui/ProgressBar.tsx && git commit -m "feat(ui): replace unused framer-motion with motion, honour reduced motion"`

---

### Task 3: Roadmap page (panel, card, legend, collapsible levels, rows)

**Files:**
- Create: `src/components/lesson/roadmap/ProgressPanel.tsx`, `ContinueCard.tsx`, `StatusLegend.tsx`, `LevelSection.tsx`, `LessonRow.tsx`
- Modify: `src/app/(dashboard)/lesson/page.tsx`
- Test: `e2e/lesson-roadmap.spec.ts`

**Interfaces:**
- Consumes (Task 1): `buildRoadmap`, `Roadmap`, `RoadmapLevel`, `RoadmapRow`, `RoadmapLesson`, `STATUS_LABEL`, `LEVELS`, `Level`.
- Produces:
  - `ProgressPanel({ completed, total, percent }: Pick<Roadmap, "completed" | "total" | "percent">)`
  - `ContinueCard({ next }: { next: RoadmapLesson | null })`
  - `StatusLegend()`
  - `LevelSection({ level, open, onToggle }: { level: RoadmapLevel; open: boolean; onToggle: () => void })`
  - `LessonRow({ row }: { row: RoadmapRow })`

- [ ] **Step 1: Write the failing E2E tests** in `e2e/lesson-roadmap.spec.ts`, using `createUser`, `loginAndWaitForDashboard`, `query`, `test` and `expect` from `./fixtures`, as `e2e/lesson.spec.ts` does:
  - `test("new learner sees the roadmap with A1 open and the first lesson as Sekarang")`: progress text `0 dari {total} pelajaran selesai` is visible, with `total` from `SELECT count(*) FROM "Lesson"`. The link `Lanjutkan` points to `/lesson/{first lesson id}` (first by level rank, then `order`). The button `Level A1` has `aria-expanded="true"`, and `Level A2` has `"false"`. The first A1 row link contains `Sekarang`.
  - `test("opening and closing a level")`: clicking `Level B1` sets `aria-expanded="true"` and shows a link to a B1 lesson. Clicking it again sets `"false"` and the B1 links are gone.
  - `test("all complete shows the finished state with every level closed")`: insert a `LessonCompletion` row for every lesson for the user via `query` (columns as in `prisma/schema.prisma` `model LessonCompletion`). The page shows `Semua pelajaran selesai`, there's no `Lanjutkan` link, and all four level buttons have `aria-expanded="false"`.

- [ ] **Step 2: Run the tests to verify they fail**
  Run: `npm run test:db:up && npx playwright test e2e/lesson-roadmap.spec.ts --project=desktop`
  Expected: FAIL. The current page has no `Lanjutkan` link and no `Level A1` button.

- [ ] **Step 3: Build the components and page**
  - `page.tsx` keeps its loading, error and toast handling. It maps the tRPC data to `RoadmapLesson[]` and calls `buildRoadmap` inside `React.useMemo`. Open levels are `useState<Set<Level>>`, initialised once data arrives to `{next.level}` (empty when `next` is null). The search box and filter buttons are removed (search returns in Task 4). Order on the page: heading "Pelajaran", `ProgressPanel`, `ContinueCard`, `StatusLegend`, then one `LevelSection` per level.
  - `ProgressPanel`: title `Progres keseluruhan`, the text `{completed} dari {total} pelajaran selesai`, and `ProgressBar value={percent} showPercent` with label `Progres keseluruhan`.
  - `ContinueCard`: when `next` exists, a `Link` with visible text `Lanjutkan` and the next lesson's title and level badge, prefixed "Mulai dari". When it's null, a `Card` with `Semua pelajaran selesai` and no link.
  - `StatusLegend`: the three labels from `STATUS_LABEL`, each with its own icon. Use lucide `CheckCircle2` (Selesai), `PlayCircle` (Sekarang) and `Circle` (Berikutnya), and use the same icon and colour in `LessonRow`.
  - `LevelSection`: an `h2` containing a `<button type="button" aria-expanded={open} aria-controls={\`level-${level.level}-panel\`}>` whose accessible name starts `Level {A1}`. The header shows the badge, `{completed} dari {total} selesai` and `ProgressBar ariaLabel={\`Progres level ${level.level}\`}`. The panel `<div id="level-…-panel">` is **always rendered** (so `aria-controls` never points at a missing id). Inside it, `AnimatePresence initial={false}` wraps a `motion.div` that exists only when `open`, with `initial={{ height: 0, opacity: 0 }}`, `animate={{ height: "auto", opacity: 1 }}`, `exit={{ height: 0, opacity: 0 }}` and `overflow-hidden`. A level with `total === 0` shows today's `EmptyState` text inside the panel.
  - `LessonRow`: a `Link href={\`/lesson/${row.id}\`}` containing the title, `{estimatedMinutes} menit` and the status icon plus `STATUS_LABEL[row.status]` as visible text. Give it `data-roadmap-row` (Task 5 targets rows with it).
  - Page entrance: wrap the page body in `motion.div` with `initial={{ opacity: 0, y: 8 }}`, `animate={{ opacity: 1, y: 0 }}`, `transition={{ duration: 0.3 }}`.

- [ ] **Step 4: Run the tests to verify they pass, plus the guarded suites**
  Run: `npx playwright test e2e/lesson-roadmap.spec.ts e2e/lesson.spec.ts e2e/a11y.spec.ts e2e/responsive.spec.ts`
  Expected: all pass. `lesson.spec.ts` is unchanged.

- [ ] **Step 5: Commit**
  `git add src/components/lesson/roadmap "src/app/(dashboard)/lesson/page.tsx" e2e/lesson-roadmap.spec.ts && git commit -m "feat(lesson): roadmap page with progress, continue card and collapsible levels"`

---

### Task 4: ⌘K lesson search

**Files:**
- Create: `src/components/lesson/roadmap/LessonSearch.tsx`
- Modify: `src/app/(dashboard)/lesson/page.tsx`
- Test: `e2e/lesson-roadmap.spec.ts`

**Interfaces:**
- Consumes: `searchLessons`, `RoadmapRow`, `STATUS_LABEL` (Task 1), and `Modal` from `@/components/ui` (`isOpen, onClose, title, children`).
- Produces: `LessonSearch({ rows }: { rows: RoadmapRow[] })`, which renders its own trigger button and dialog. The page passes `roadmap.levels.flatMap(l => l.rows)`.

- [ ] **Step 1: Write the failing E2E tests** in `e2e/lesson-roadmap.spec.ts`:
  - `test("search button opens a dialog that finds a lesson")`: click the button `Cari materi`. A `dialog` named `Cari materi` appears. Fill its textbox with the first B2 lesson's title (from the DB) and expect a link to `/lesson/{id}` inside the dialog.
  - `test("ControlOrMeta+K toggles search without opening twice")`: `page.keyboard.press("ControlOrMeta+K")` gives exactly 1 dialog. Pressing it again with focus in the dialog's input gives 0 dialogs. Pressing `Escape` after reopening gives 0.
  - `test("search shows an empty message for no match")`: typing `zzzz-tidak-ada` shows `Pelajaran tidak ditemukan`.

- [ ] **Step 2: Run them to verify they fail**
  Run: `npx playwright test e2e/lesson-roadmap.spec.ts -g "search|ControlOrMeta" --project=desktop`
  Expected: FAIL, no `Cari materi` button.

- [ ] **Step 3: Implement `LessonSearch`**
  - The trigger is a `button` with visible text `Cari materi` and a `kbd` hint (`⌘K` when `navigator.platform` includes `Mac`, otherwise `Ctrl K`, chosen after mount to avoid a hydration mismatch).
  - A `window` `keydown` listener in `useEffect` (removed on cleanup) toggles open when `(e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"`, and calls `e.preventDefault()`.
  - The dialog is `Modal title="Cari materi"` containing an `Input` (placeholder `Cari pelajaran...`). Results come from `searchLessons(rows, query)` as links showing title, level badge and status. With a non-empty query and no results, it shows `Pelajaran tidak ditemukan`. The query resets when the dialog closes.
  - Place `LessonSearch` between `ContinueCard` and `StatusLegend` in `page.tsx`.

- [ ] **Step 4: Run the tests to verify they pass, plus axe**
  Run: `npx playwright test e2e/lesson-roadmap.spec.ts e2e/a11y.spec.ts`
  Expected: all pass.

- [ ] **Step 5: Commit**
  `git add src/components/lesson/roadmap/LessonSearch.tsx "src/app/(dashboard)/lesson/page.tsx" e2e/lesson-roadmap.spec.ts && git commit -m "feat(lesson): cmd/ctrl+K lesson search"`

---

### Task 5: Anime.js staggered row reveal

**Files:**
- Create: `src/components/lesson/roadmap/useStaggerReveal.ts`
- Modify: `src/components/lesson/roadmap/LevelSection.tsx`
- Test: `e2e/lesson-roadmap.spec.ts`

**Interfaces:**
- Consumes: `LevelSection` from Task 3, and rows marked `data-roadmap-row`.
- Produces: `useStaggerReveal(root: React.RefObject<HTMLElement | null>, active: boolean): void`

- [ ] **Step 1: Write the failing E2E test**
  - `test("rows are fully visible at once with reduced motion")`: `await page.emulateMedia({ reducedMotion: "reduce" })` before `goto("/lesson")`. Open `Level B1`, then immediately read `getComputedStyle(el).opacity` for every `[data-roadmap-row]` in the B1 panel. Expect all to be `"1"`.
  - `test("rows end fully visible with motion")`: same, without emulation. Use `expect.poll` (timeout 2000 ms) until every B1 row's opacity is `"1"`.

- [ ] **Step 2: Run them to verify the motion test fails**
  Run: `npx playwright test e2e/lesson-roadmap.spec.ts -g "rows" --project=desktop`
  Expected: the reduced-motion test may already pass, since there's no animation yet. Note the result. If both pass, check that the hook, once added, is what's being tested: temporarily set its final opacity to `0.5` and confirm the motion test fails, then revert.

- [ ] **Step 3: Implement `useStaggerReveal`** with `createScope({ root, mediaQueries: { reduce: "(prefers-reduced-motion: reduce)" } })` inside `useEffect([active])`. In `.add(self => …)`: if `!active` or `self.matches.reduce`, do nothing. Otherwise `animate("[data-roadmap-row]", { opacity: { from: 0 }, y: { from: 12 }, delay: stagger(40), duration: 320, ease: "outQuad" })`. Return `() => scope.revert()`. Only `from` values are set, so the final state is the rows' normal CSS. In `LevelSection`, call it with a ref on the open `motion.div` and `active = open`.

- [ ] **Step 4: Run the tests to verify they pass**
  Run: `npx playwright test e2e/lesson-roadmap.spec.ts`
  Expected: all pass.

- [ ] **Step 5: Commit**
  `git add src/components/lesson/roadmap e2e/lesson-roadmap.spec.ts && git commit -m "feat(lesson): staggered row reveal with Anime.js, off under reduced motion"`

---

### Task 6: Dashboard chart on shadcn's chart component

**Files:**
- Create: `src/components/ui/chart.tsx`
- Modify: `src/app/(dashboard)/dashboard/page.tsx` (the weekly-activity `BarChart`, about lines 320–354)
- Test: `e2e/responsive.spec.ts`, `e2e/a11y.spec.ts` (existing; must keep passing)

**Interfaces:**
- Produces: `src/components/ui/chart.tsx`, exporting `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartStyle` and type `ChartConfig`, as in the registry.

- [ ] **Step 1: Add `chart.tsx` from the registry**
  Run: `curl -s https://ui.shadcn.com/r/styles/new-york-v4/chart.json | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0)).files[0].content)' > src/components/ui/chart.tsx`
  Then change exactly one line: `import { cn } from "cn"` becomes `import { cn } from "@/lib/utils"`. Expected: `npx tsc --noEmit` exits 0 (recharts 3.8.x already provides `TooltipValueType`). If the registry content has changed so that the export list differs from the one above, stop and report.

- [ ] **Step 2: Rewrite the chart block in `dashboard/page.tsx`.** Replace `ResponsiveContainer` + `Tooltip` with `<ChartContainer config={chartConfig} className="h-[120px] w-full">`, where `const chartConfig = { count: { label: "Aktivitas", color: "var(--color-primary)" } } satisfies ChartConfig`. Keep `BarChart data={weeklyActivity} barSize={24}`, `XAxis` and `YAxis hide allowDecimals={false}`. Use `<ChartTooltip content={<ChartTooltipContent />} />`. Keep the per-bar `Cell` colours: today `var(--color-accent)`, others `color-mix(in srgb, var(--color-primary) 30%, transparent)`. Delete the `var(--muted-foreground)` and `var(--border)` styles (undefined variables). `ChartContainer`'s own classes colour the ticks with `fill-muted-foreground`. Remove now-unused recharts imports.

- [ ] **Step 3: Verify**
  Run: `npx tsc --noEmit && npm run lint && npx playwright test e2e/a11y.spec.ts e2e/responsive.spec.ts`
  Expected: tsc exit 0, ESLint `0 errors`, both specs pass. Then open `/dashboard` with `npm run dev`. Bars render 120 px tall, today's bar is gold, and the tooltip shows on hover.

- [ ] **Step 4: Commit**
  `git add src/components/ui/chart.tsx "src/app/(dashboard)/dashboard/page.tsx" && git commit -m "feat(dashboard): weekly chart on shadcn chart component"`

---

### Task 7: Whole-branch verification

- [ ] **Step 1: Run every gate CI runs, plus the build**
  Run: `npx prisma generate && npx tsc --noEmit && npm run lint && npm test && npm audit --omit=dev --audit-level=high && npm run build && npx playwright test`
  Expected: each exits 0. Vitest includes `roadmap.test.ts`, and Playwright includes `lesson-roadmap.spec.ts`.

- [ ] **Step 2: Manual check in the browser**, with `npm run dev` at desktop and 375 px width:
  - A level opens and closes smoothly, and rows stagger in.
  - ⌘K / Ctrl K opens search.
  - Progress bars fill.
  - With the OS "reduce motion" setting on (or DevTools rendering emulation), nothing animates.
  - There's no horizontal scroll at 375 px.

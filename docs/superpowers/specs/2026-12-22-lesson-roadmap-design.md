# Lesson roadmap redesign

Date: 2026-12-22 · Status: draft, awaiting approval

## Intent

Turn the lesson list (`/lesson`) from a flat, filterable grid into a guided
path, in the style of navia.id's German roadmap. The learner should see at a
glance how far they are, which lesson is next, and what comes after it. Motion
should make the page feel polished for a portfolio demo without getting in the
way of learning.

## What exists today (verified in code)

- `src/app/(dashboard)/lesson/page.tsx` is a client component. It calls
  `trpc.lesson.getLessons`, groups lessons by level (A1, A2, B1, B2), and offers
  a title search box and level filter buttons ("Semua", A1–B2).
- Each lesson item already carries `id, title, slug, description, level, order,
  estimatedMinutes, isCompleted` (`src/server/routers/lesson.ts`). The roadmap
  needs no API or database change.
- `order` is global, not per level. In the seed, orders 1–20 run A1→B2 in blocks
  of five, then orders 21–24 add one more A1, A2, B1 and B2 lesson each.
- The levels in the schema are A1, A2, B1 and B2 only (`LevelEnum`).
- The UI kit in `src/components/ui` has `Badge` (with per-level variants), `Card`,
  `Input`, `Modal` (focus trap, Escape to close, `role="dialog"`), `ProgressBar`,
  `EmptyState`, `PageSkeleton` and `Toast`.
- `framer-motion` 12 is a dependency but nothing in `src/` imports it.
- Nothing in `src/` handles `prefers-reduced-motion` yet.
- The dashboard bar chart (`src/app/(dashboard)/dashboard/page.tsx`) uses raw
  Recharts. Its axis labels and tooltip border use `var(--muted-foreground)` and
  `var(--border)`. Those variables are not defined: the theme only defines
  `--color-*` names. The browser drops those colours today.

## Goals

1. **Progress panel** at the top of `/lesson`: lessons completed out of the total
   across all levels, as a count, a percentage and a bar.
2. **"Lanjutkan" card** linking to the next lesson. The next lesson is the first
   incomplete lesson when lessons are sorted by level (A1 < A2 < B1 < B2), then by
   `order` within the level. When every lesson is complete, the card says so and
   links nowhere.
3. **Collapsible level sections** A1–B2. Each header shows the level badge, its
   name, "x dari y selesai" and a small progress bar. The header is a button with
   `aria-expanded` and `aria-controls`. By default, only the level holding the
   next lesson is open; when everything is complete, all start closed. The learner
   can open or close any level. An empty level keeps today's empty state.
4. **Lesson rows with a status.** Each row is a single link containing the title,
   the minutes and one status label: "Selesai" (completed), "Sekarang" (the next
   lesson) or "Berikutnya" (any other incomplete lesson). A legend above the
   sections explains the three labels.
5. **⌘K search.** A "Cari materi" button with a ⌘K / Ctrl K hint opens the
   existing `Modal` with a search input. It filters lesson titles the same way as
   today (case-insensitive substring) and shows matches as links with their
   level and status. ⌘K or Ctrl K opens it from anywhere on the page; Escape
   closes it.
6. **Motion** (`motion` package, imported from `motion/react`): open and close
   animation for level sections, progress bars that fill when they appear, and an
   entrance animation for the page content.
7. **Anime.js** (`animejs` v5): a staggered reveal of a level's lesson rows when
   the section opens, using `createScope()` inside `useEffect` with `revert()` on
   cleanup, as the Anime.js React guide shows.
8. **Reduced motion.** When the operating system asks for reduced motion, Motion
   animations and the Anime.js stagger do not run, and content appears in its
   final state.
9. **Dashboard chart on shadcn's chart component.** The weekly-activity bar chart
   uses `ChartContainer`, `ChartTooltip` and `ChartTooltipContent`, with colours
   taken from the existing theme tokens. It looks the same as today (weekly bars,
   today highlighted in accent) and the undefined-colour bug goes away.

## Non-goals

- New levels (A0, C1, C2), new lessons, or any API or database change.
- Animated transitions between routes (see "Changes from the approved sketch").
- Redesigning the lesson detail page, the dashboard layout or any other page.

## Anti-goals (a failure even if it works)

- Any change to the "Tinte & Gold" palette, or any contrast below WCAG AA.
- Content that keyboard or screen-reader users can't reach.
- Layout shift or horizontal overflow on mobile.
- Animation that still plays when the learner asked for reduced motion.

## Constraints

- **E2E (`e2e/lesson.spec.ts`).** The test opens `/lesson` and clicks the first
  link whose name contains the first lesson's title (lowest `order`). After
  completing that lesson, it expects the first such link to contain "Selesai".
  So rows stay links containing the title and status text, and A1 is open by
  default for a learner whose next lesson is in A1. The "Lanjutkan" card is also
  a link containing the next lesson's title. That is fine because it points to
  the same lesson the test clicks, and after completion it points to a different
  title.
- **Accessibility scan (`e2e/a11y.spec.ts`)** runs axe on `/lesson`, and the
  responsive check (`e2e/responsive.spec.ts`) checks the page on small screens.
  Both must keep passing.
- Copy stays in Indonesian, like the rest of the app.
- Next.js 16 (per AGENTS.md, read `node_modules/next/dist/docs/` before touching
  Next APIs). The page is already a client component.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Rebuild `/lesson` in place on the existing UI kit. Add `motion` and `animejs`. Add only shadcn's chart component, by hand, mapped to the existing tokens. | Keeps the palette and the existing accessible `Modal`. The ⌘K box is our own, not shadcn's Command. |
| B | Run `shadcn init` and use shadcn's Accordion, Command and Chart. | More ready-made parts, but `init` rewrites `globals.css` (the palette) and adds Radix and cmdk. |
| C | Motion only, no Anime.js. | One animation library, but you asked for Anime.js. |

You picked A ("sounds right") on 2026-12-22.

## Changes from the approved sketch

These came out of reading the code after you approved, and need your OK:

1. **Page transitions become a page entrance animation.** Animated transitions
   *between* routes in the App Router are not covered by the Motion pages I
   checked, so I won't promise them. The roadmap content animates in when the
   page loads instead.
2. **The level filter buttons go away.** Collapsible sections plus ⌘K search
   replace them.
3. **"Next lesson" is level first, then `order`.** Sorting by `order` alone would
   make lesson 21 (an A1 lesson) come after all of B2.

## Dependencies

- Add `motion` (15.x; peers React 18 or 19) and `animejs` (5.x; MIT).
- Remove `framer-motion`: unused, and Motion is its successor ("Framer Motion is
  now Motion").
- Keep `recharts` 3.x. shadcn's chart is built on Recharts v3.
- Add `src/components/ui/chart.tsx` from shadcn. No `components.json`, no
  `shadcn init`, no palette change. Any chart tokens it needs map to existing
  colours.

## Left to the builder

- How the page splits into components and files, and exact durations and easings.
- Verifying, against the installed packages, the exact Motion reduced-motion API
  and the shadcn chart source before using them. Nothing here may rely on an API
  that hasn't been checked in the installed package or its official docs.
- Tests: unit tests for the next-lesson and status rules (pure functions), the
  existing E2E suite unchanged and passing, and an E2E test for ⌘K search.

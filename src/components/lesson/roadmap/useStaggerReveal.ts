import { animate, createScope, stagger } from "animejs";
import * as React from "react";

/**
 * Staggers the `[data-roadmap-row]` children of `root` in when `active`
 * turns true. Only `from` values are set, so rows end at their normal CSS.
 * Does nothing when the OS asks for reduced motion.
 */
export function useStaggerReveal(
	root: React.RefObject<HTMLElement | null>,
	active: boolean
): void {
	React.useEffect(() => {
		if (!active || !root.current) return;

		const scope = createScope({
			root: root.current,
			mediaQueries: { reduce: "(prefers-reduced-motion: reduce)" },
		}).add((self) => {
			if (self?.matches.reduce) return;
			animate("[data-roadmap-row]", {
				opacity: { from: 0 },
				y: { from: 12 },
				delay: stagger(40),
				duration: 320,
				ease: "outQuad",
			});
		});

		return () => {
			scope.revert();
		};
	}, [active, root]);
}

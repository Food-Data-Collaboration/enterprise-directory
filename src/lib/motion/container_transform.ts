import { cubicInOut } from "svelte/easing";
import type { TransitionConfig } from "svelte/transition";
import { prefersReducedMotion } from "#lib/map/marker_motion.ts";

type Box = Pick<DOMRect, "top" | "right" | "bottom" | "left">;
export type Insets = { top: number; right: number; bottom: number; left: number };

/** Clip insets that crop `to` down to `from`, clamped so the clip never grows past `to`. */
export function morphInsets(from: Box, to: Box): Insets {
    return {
        top: Math.max(0, from.top - to.top),
        right: Math.max(0, to.right - from.right),
        bottom: Math.max(0, to.bottom - from.bottom),
        left: Math.max(0, from.left - to.left),
    };
}

/** Maps t in [start, end] onto [0, 1], clamped. */
const ramp = (t: number, start: number, end: number) =>
    Math.min(1, Math.max(0, (t - start) / (end - start)));

/**
 * Container transform: the node grows out of `origin`'s bounds (and shrinks back into them on
 * outro), while its content fades in through `--ct-content-opacity`. Falls back to a fade when
 * there is no origin on screen or the user prefers reduced motion.
 */
export function containerTransform(
    node: HTMLElement,
    {
        origin,
        duration = 350,
        easing = cubicInOut,
    }: { origin: Element | null | undefined; duration?: number; easing?: (t: number) => number },
): TransitionConfig {
    if (!origin?.isConnected || prefersReducedMotion())
        return { duration: 150, css: (t) => `opacity: ${t}` };

    const insets = morphInsets(origin.getBoundingClientRect(), node.getBoundingClientRect());
    const radius = parseFloat(getComputedStyle(origin).borderTopLeftRadius) || 0;

    return {
        duration,
        css: (t) => {
            const u = 1 - easing(t);
            const { top, right, bottom, left } = insets;
            return `clip-path: inset(${top * u}px ${right * u}px ${bottom * u}px ${left * u}px round ${radius * u}px);
                --ct-content-opacity: ${ramp(t, 0.3, 0.8)};`;
        },
    };
}

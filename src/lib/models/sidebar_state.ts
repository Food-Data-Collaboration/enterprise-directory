/**
 * How the filter sidebar behaves, set by SIDEBAR_STATE:
 * - none:   no sidebar at all
 * - fixed:  always open on desktop; toggleable overlay on mobile
 * - toggle: opened and closed with the Filter button
 */
export const SIDEBAR_STATES = ["none", "fixed", "toggle"] as const;
export type SidebarState = (typeof SIDEBAR_STATES)[number];
export const DEFAULT_SIDEBAR_STATE: SidebarState = "toggle";

function isSidebarState(value: string): value is SidebarState {
    return (SIDEBAR_STATES as readonly string[]).includes(value);
}

export function parseSidebarState(
    value: string | null | undefined,
    fallback: SidebarState = DEFAULT_SIDEBAR_STATE,
): SidebarState {
    const normalised = value?.trim().toLowerCase();
    if (!normalised) return fallback;
    if (isSidebarState(normalised)) return normalised;

    console.warn(
        `Unknown sidebar state "${value}", using "${fallback}". Expected one of: ${SIDEBAR_STATES.map((s) => s.toUpperCase()).join(", ")}.`,
    );
    return fallback;
}

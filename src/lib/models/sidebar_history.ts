/**
 * Gives an open sidebar view (filters or a profile) its own history entry, so the browser's
 * back button or swipe-back gesture closes it instead of leaving the page. Each host supplies
 * an implementation: the app uses SvelteKit's shallow routing, the web component the raw
 * History API (its host page owns the router).
 */
export interface SidebarHistory {
    /** Add an entry for the current URL. */
    push(): void;
    /** Remove the entry `push` added. */
    back(): void;
    /** Call `close` when the browser pops the entry. Returns an unsubscribe. */
    onPop(close: () => void): () => void;
}

const MARKER = "enterpriseDirectorySidebar";

function hasMarker(state: unknown): boolean {
    return typeof state === "object" && state !== null && MARKER in state;
}

export function browserSidebarHistory(): SidebarHistory {
    return {
        push: () => history.pushState({ ...history.state, [MARKER]: true }, ""),
        back: () => history.back(),
        onPop(close) {
            const listener = (event: PopStateEvent) => {
                if (!hasMarker(event.state)) close();
            };
            window.addEventListener("popstate", listener);
            return () => window.removeEventListener("popstate", listener);
        },
    };
}

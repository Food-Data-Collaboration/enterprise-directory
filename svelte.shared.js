import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// Svelte options shared by the SvelteKit app (vite.config.ts), the web component
// build (vite.web-component.config.ts) and eslint. SvelteKit 3 no longer reads
// svelte.config.js, and refuses to start while one exists.

export const preprocess = vitePreprocess();

export const compilerOptions = {
	// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
	/** @param {{ filename: string }} options */
	runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)

	// customElement lives in vite.web-component.config.ts, not here. Enabling it for
	// the app makes Svelte hand every component's <style> to the runtime as a string
	// instead of letting SvelteKit extract it to a stylesheet, so the CSS only lands
	// once hydration runs — an unstyled flash on first paint.
};

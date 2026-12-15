import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { compilerOptions, preprocess } from './svelte.shared.js';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
			preprocess,
			compilerOptions,
			// Inline the small per-component stylesheets (each 0–2 KB) instead of making
			// the first paint wait on several render-blocking requests.
			inlineStyleThreshold: 4096,
			paths: {
				relative: false
			}
		})
	],
	css: {
		preprocessorOptions: {
			scss: {
				// Sass reads `#lib/...` as a URL fragment (this file), so no alias here.
				loadPaths: [resolve('src/lib')],
				additionalData: `
					@use 'styles/variables' as *;
				`
			}
		}
	},
	test: {
		// Logic-only suite: no DOM, no component mounting. Add a second project in
		// browser mode when the UI is stable enough to assert against.
		environment: 'node',
		include: ['src/**/*.test.ts']
	}
});
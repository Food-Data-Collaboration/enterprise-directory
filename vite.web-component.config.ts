import { defineConfig, loadEnv, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { publicEnv } from './src/env.config';
import { preprocess, compilerOptions } from './svelte.shared.js';

const shims = resolve('./src/web-component');

const COMPONENT_STYLES_TOKEN = '__ENTERPRISE_DIRECTORY_COMPONENT_STYLES__';

function inlineComponentStyles(): Plugin {
	return {
		name: 'inline-component-styles',
		enforce: 'post',
		generateBundle(_options, bundle) {
			const stylesheets = Object.keys(bundle).filter((file) => file.endsWith('.css'));

			const css = stylesheets
				.map((file) => {
					const { source } = bundle[file] as { source: string | Uint8Array };
					delete bundle[file];
					return typeof source === 'string' ? source : Buffer.from(source).toString('utf8');
				})
				.join('\n');

			if (css.length === 0) {
				throw new Error(
					'Cannot build the web component: rolldown extracted no component CSS. ' +
					'Check that customElement is still scoped to the root component, or the ' +
					'components compile in injected mode and their styles never reach the shadow root.'
				);
			}

			const chunks = Object.values(bundle).filter(
				(output) => output.type === 'chunk' && output.code.includes(COMPONENT_STYLES_TOKEN)
			);

			if (chunks.length === 0) {
				throw new Error(
					`Cannot build the web component: ${COMPONENT_STYLES_TOKEN} is not in the bundle. ` +
					'styles.web-component.ts must ship it in place of the component CSS.'
				);
			}

			for (const chunk of chunks) {
				if (chunk.type !== 'chunk') continue;
				chunk.code = chunk.code.replaceAll(COMPONENT_STYLES_TOKEN, escapeStringLiteral(css));
			}
		}
	};
}

const ENV_MODULE_ID = '\0enterprise-directory:env';

/**
 * Stands in for `$app/env` and `$app/env/public`, which only exist under SvelteKit.
 * Generated from `publicEnv` so every declared variable reaches the component
 * without a hand-kept export list.
 */
function envModule(env: Record<string, string>): Plugin {
	return {
		name: 'enterprise-directory-env',
		enforce: 'pre',
		resolveId(source) {
			if (source === '$app/env' || source === '$app/env/public') return ENV_MODULE_ID;
		},
		load(id) {
			if (id !== ENV_MODULE_ID) return;

			const values = Object.keys(publicEnv).map(
				(key) => `export const ${key} = ${JSON.stringify(env[key]) ?? 'undefined'};`
			);
			return [...values, 'export const dev = import.meta.env.DEV;', 'export const browser = true;'].join('\n');
		}
	};
}

const ASSET_URL_PREFIX = '\0enterprise-directory:asset-url:';

/**
 * Resolves each specifier to the URL of its file, emitted as its own hashed asset next
 * to the bundle. Library mode would otherwise base64 these into the JS; as files they
 * stay out of the parse and cache separately. Needs CORS on the host.
 */
function assetUrls(files: Record<string, { path: string; name: string }>): Plugin {
	return {
		name: 'enterprise-directory-asset-urls',
		// Ahead of Vite's own `?url` handling, which inlines in library mode.
		enforce: 'pre',
		resolveId(source) {
			if (source in files) return ASSET_URL_PREFIX + source;
		},
		load(id) {
			if (!id.startsWith(ASSET_URL_PREFIX)) return;
			const { path, name } = files[id.slice(ASSET_URL_PREFIX.length)];
			const reference = this.emitFile({ type: 'asset', name, source: readFileSync(path) });
			return `export default import.meta.ROLLUP_FILE_URL_${reference};`;
		}
	};
}

function escapeStringLiteral(css: string): string {
	return css
		.replace(/\\/g, '\\\\')
		.replace(/["'`$]/g, (character) => `\\${character}`)
		.replace(/\n/g, '\\n')
		.replace(/\r/g, '\\r')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
}

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');

	const missing = Object.entries(publicEnv)
		.filter(([key, { required }]) => required && !env[key])
		.map(([key]) => key);

	if (missing.length > 0) {
		throw new Error(
			`Cannot build the web component: ${missing.join(', ')} ` +
			`${missing.length === 1 ? 'is' : 'are'} missing. ` +
			`Set ${missing.length === 1 ? 'it' : 'them'} in .env or in the build environment.`
		);
	}

	return {
		// Emitted assets (the maplibre worker, the font) must resolve next to the bundle,
		// via `new URL(…, import.meta.url)`. Vite 8.1 did that by default for library
		// builds; 8.4 emits root-absolute `/file.js` instead, which 404s on any host.
		base: './',
		plugins: [
			svelte({
				preprocess,
				compilerOptions: {
					...compilerOptions,
					customElement: ({ filename }) =>
						filename.endsWith('enterprise-directory.svelte')
				}
			}),
			inlineComponentStyles(),
			envModule(env),
			assetUrls({
				'virtual:enterprise-directory/font-url': {
					path: resolve('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
					name: 'inter-latin-wght-normal.woff2'
				},
				// Named .js so hosts serve it with a JavaScript MIME type.
				'maplibre-gl/dist/maplibre-gl-worker.mjs?url': {
					path: resolve('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'),
					name: 'maplibre-gl-worker.js'
				}
			})
		],
		css: {
			preprocessorOptions: {
				scss: {
					// Sass reads `#lib/...` as a URL fragment (this file), so no alias here.
					loadPaths: [resolve('src/lib')],
					additionalData: `
						@use 'styles/variables' as * with ($web-component: true);
					`
				}
			}
		},
		resolve: {
			alias: {
				'#lib': resolve('./src/lib'),
				'$app/paths': resolve(shims, 'paths.web-component.ts'),
				'maplibre-gl/dist/maplibre-gl.css': resolve(shims, 'empty.web-component.ts')
			}
		},
		build: {
			lib: {
				entry: resolve(__dirname, 'src/web-component/enterprise-directory.ts'),
				name: 'enterprise-directory',
				fileName: 'enterprise-directory',
				formats: ['es' as const]
			},
			outDir: 'dist/web-component',
			emptyOutDir: true,
			rolldownOptions: {
				output: {
					// Vite skips whitespace minification for ES libraries, to leave them
					// readable for downstream bundlers. This file goes straight to browsers.
					minify: true,
					comments: { annotation: false, jsdoc: false, legal: true },
					// Lazily loaded parts (the map library, analytics) become hashed chunks
					// next to enterprise-directory.js, fetched from the same host on demand.
					chunkFileNames: '[name]-[hash].js',
					assetFileNames: '[name]-[hash][extname]'
				}
			}
		}
	};
});

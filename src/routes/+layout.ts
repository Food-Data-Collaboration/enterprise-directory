import type { LayoutLoad } from './$types';
import { browser } from '$app/env';
import { enterpriseSource } from '#lib/data/index.ts';

export const load: LayoutLoad = async ({ fetch }) => {
	if (!browser) return { directoryPromise: null, cachedDirectory: null };

	return {
		directoryPromise: enterpriseSource.fetchDirectory(fetch),
		cachedDirectory: enterpriseSource.cachedDirectory?.() ?? null
	};
};

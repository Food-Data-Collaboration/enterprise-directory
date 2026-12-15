import type { HandleClientError } from '@sveltejs/kit/hooks';
import { analytics } from '#lib/analytics/index.ts';

// Kit 3 also runs this for expected `error(...)` throws (kind 'app'), which Kit 2
// never sent here. Report only what Kit 2 reported. Returning nothing keeps the
// default status and message.
export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind === 'app') return;
	analytics.catch(error);
};

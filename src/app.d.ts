// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** Set while the sidebar shows filters or a profile, so back closes them. */
			sidebar?: boolean;
		}
		// interface Platform {}
	}
}

export { };

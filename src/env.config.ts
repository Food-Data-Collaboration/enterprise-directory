export const publicEnv = {
	CLIENT_NAME: { required: true },
	DATA_HOST: { required: true },
	MAP_CENTRE_LNG: { required: true },
	MAP_CENTRE_LAT: { required: true },
	MAP_ZOOM: { required: false },
	MAP_ZOOM_MIN: { required: false },
	MAP_ZOOM_MAX: { required: false },
	MAP_BOUND_SW_LNG: { required: false },
	MAP_BOUND_SW_LAT: { required: false },
	MAP_BOUND_NE_LNG: { required: false },
	MAP_BOUND_NE_LAT: { required: false },
	MAP_CLUSTER_RADIUS: { required: false },
	MAP_CLUSTER_MAX_ZOOM: { required: false },
	ENABLE_PRODUCTS: { required: true },
	POSTHOG_PROJECT_TOKEN: { required: false },
	POSTHOG_HOST: { required: false },
	POSTHOG_ASSETS_HOST: { required: false },
	USE_DUMMY_DATA: { required: false },
	DISPLAY_MODE: { required: false },
	DISPLAY_MODE_MOBILE: { required: false },
	SIDEBAR_STATE: { required: false }
} as const;

export type PublicEnvKey = keyof typeof publicEnv;

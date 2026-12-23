import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			// The FACEIT client checks these as it loads, though the tests never call it.
			env: {
				VITE_FACEIT_API_URL: "http://faceit.test/",
				VITE_FACEIT_API_KEY: "test",
				VITE_GA_MEASUREMENT_ID: "G-TEST",
			},
		},
	}),
);

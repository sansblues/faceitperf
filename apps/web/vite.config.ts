import { copyFile } from "node:fs/promises";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig, type Plugin } from "vite";

// Cloudflare Pages answers unknown addresses with 404.html. The app shows its own page for them.
const notFoundPage: Plugin = {
	name: "not-found-page",
	apply: "build",
	closeBundle: () => copyFile("dist/index.html", "dist/404.html"),
};

export default defineConfig({
	plugins: [react(), tailwindcss(), notFoundPage],
	resolve: {
		alias: {
			"~": "/src",
		},
	},
	server: {
		proxy: {
			"/faceit": "http://localhost:8788",
			"/steam": "http://localhost:8788",
		},
	},
});

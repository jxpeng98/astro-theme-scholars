// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import mdx from "@astrojs/mdx";
import UnoCSS from "unocss/vite";
import siteConfig from "./src/side.config";
import { withTrailingSlash } from "./src/lib/site-url";

export default defineConfig({
	site: withTrailingSlash(siteConfig.siteUrl),
	integrations: [
		sitemap(),
		mdx(),
		{
			name: "scholars:social-image",
			hooks: {
				"astro:config:done": ({ logger }) => {
					if (/\.svg(?:[?#]|$)/i.test(siteConfig.ogImage ?? "")) {
						logger.warn(
							`ogImage "${siteConfig.ogImage}" is an SVG, which most social platforms do not display. Use a PNG or JPEG image (1200 × 630 recommended).`,
						);
					}
				},
			},
		},
	],
	vite: {
		build: {
			assetsInlineLimit: 0,
		},
		plugins: [UnoCSS()],
	},
	image: {
		responsiveStyles: true,
	},
	prefetch: {
		prefetchAll: true,
		defaultStrategy: "hover",
	},
});

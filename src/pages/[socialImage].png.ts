import type { APIRoute } from "astro";
import { publicDir } from "astro:config/server";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { profileSocialImage } from "../config/site";
import siteConfig from "../side.config";

async function renderPortrait(size: number) {
	const background = "#fbfaf6";
	const svg = await readFile(new URL(siteConfig.hero.profileImage.slice(1), publicDir));
	const { width = size, height = size } = await sharp(svg).metadata();
	return sharp(svg, { density: (72 * size) / Math.max(width, height) })
		.resize(size, size, { fit: "contain", background })
		.flatten({ background })
		.png()
		.toBuffer();
}

export async function getStaticPaths() {
	const { path, size } = profileSocialImage;
	if (siteConfig.ogImage !== path || existsSync(new URL(path.slice(1), publicDir))) return [];
	try {
		const image = new Uint8Array(await renderPortrait(size));
		return [{ params: { socialImage: path.slice(1, -".png".length) }, props: { image } }];
	} catch (error) {
		console.warn(
			`Skipped ${path}: could not render ${siteConfig.hero.profileImage} (${(error as Error).message}).`,
		);
		return [];
	}
}

export const GET: APIRoute = ({ props }) =>
	new Response(props.image, { headers: { "Content-Type": "image/png" } });

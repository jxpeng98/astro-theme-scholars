import assert from 'node:assert/strict';
import { constants } from 'node:fs';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const project = fileURLToPath(new URL('../', import.meta.url));
const browserMode = process.argv.includes('--browser');
const fixture = await mkdtemp(join(tmpdir(), 'scholars-content-'));
const checkArgs = [join(project, 'scripts/assert-built-site.mjs'), join(fixture, 'dist')];
const options = { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE };
async function write(path, text) {
	await mkdir(dirname(join(fixture, path)), { recursive: true });
	await writeFile(join(fixture, path), text);
}

async function writeSiteConfig(profileImage, overrides = {}) {
	const config = {
		author: 'Regression Scholar',
		siteUrl: 'https://example.edu',
		hero: { headline: 'Regression headline.', subheadline: 'Regression biography.', profileImage },
		...overrides,
	};
	await write('site.config.ts', `import { defineSiteConfig } from "./src/config/site";

export const siteConfig = defineSiteConfig(${JSON.stringify(config)});
export default siteConfig;
`);
}

async function buildAndCheck() {
	for (const args of [
		[join(fixture, 'node_modules/astro/bin/astro.mjs'), 'build', '--force'],
		checkArgs,
	]) {
		try {
			await run(process.execPath, args, { cwd: fixture, maxBuffer: 8 * 1024 * 1024 });
		} catch (error) {
			throw new Error(`${error.stdout ?? ''}\n${error.stderr ?? ''}`, { cause: error });
		}
	}
}

async function expectInvalidOutput(path, edit, message) {
	const file = join(fixture, 'dist', path);
	const original = await readFile(file, 'utf8');
	const changed = edit(original);
	assert.notEqual(changed, original, `Missing test target in ${path}`);
	await writeFile(file, changed);
	try {
		await assert.rejects(run(process.execPath, checkArgs, { cwd: fixture }), message);
	} finally {
		await writeFile(file, original);
	}
}

try {
	// Keep the user's content untouched; local copies also isolate Vite's dependency cache.
	for (const path of ['src', 'public', 'astro.config.ts', 'site.config.ts', 'uno.config.ts', 'package.json', 'tsconfig.json']) {
		await cp(join(project, path), join(fixture, path), options);
	}
	await cp(join(project, 'node_modules'), join(fixture, 'node_modules'), {
		...options,
		filter: (source) => !source.split(/[\\/]/).some((part) => part === '.vite' || part === '.astro'),
	});
	for (const collection of ['posts', 'projects', 'teaching']) {
		await rm(join(fixture, 'src/content', collection), { recursive: true, force: true });
		await mkdir(join(fixture, 'src/content', collection), { recursive: true });
	}
	await mkdir(join(fixture, 'src/assets/regression'), { recursive: true });
	await sharp({ create: { width: 800, height: 400, channels: 3, background: '#294652' } })
		.png().toFile(join(fixture, 'src/assets/regression/cover.png'));
	await write('src/content/posts/regression/covered.md', `---
title: Covered note
description: An independent image optimization fixture.
publishedAt: 2025-01-01
heroImage: ../../../assets/regression/cover.png
heroImageAlt: Solid blue test image
---
Image fixture.
`);
	await write('src/data/publications.bib', '@article{single,title={Single paper},year=2025,public={yes}}\n% trailing comment\n');
	if (browserMode) {
		await write('src/data/publications.bib', '@article{single,title={Single paper},author={Doe, Jane},year=2025,public={yes}}\n@article{working,title={Working paper},year=2026,public={wp}}\n');
	}
	await write('src/content/posts/regression/note.mdx', `---
title: Regression note
description: Featured note without a cover.
publishedAt: 2099-01-01
featured: true
---
export const value = 2;

<p data-mdx-check>{value + 1}</p>

The event starts <time datetime="2026-12-13">tomorrow</time>.

中文内容与超长链接：${'LongUnbrokenIdentifier'.repeat(18)}

| ${Array.from({length:10},(_,i)=>`LongColumnName${i}`).join(' | ')} |
| ${Array(10).fill('---').join(' | ')} |
| ${Array(10).fill('ResearchData').join(' | ')} |

\`\`\`text
${'LongCodeIdentifier'.repeat(20)}
\`\`\`
`);
	await write('src/content/posts/regression/draft.mdx', `---
title: Unpublished draft
description: Must stay hidden.
publishedAt: 2099-01-01
draft: true
---
<p>Never published</p>
`);
	await write('src/content/projects/regression/project.md', `---
title: Nested project
summary: Project without a cover.
status: active
period: "2026"
order: 99
---
Project details.
`);
	await write('src/content/teaching/regression/course.md', `---
title: Nested course
code: TEST 101
summary: Course in a subdirectory.
term: Spring 2026
status: current
order: 99
---
Course details.
`);
	await buildAndCheck();
	const mdx = await readFile(join(fixture, 'dist/posts/regression/note/index.html'), 'utf8');
	assert.equal(mdx.match(/<p data-mdx-check(?:="[^"]*")?>(.*?)<\/p>/)?.[1], '3', 'MDX expressions must render');
	assert.match(mdx, /<table>/, 'MDX tables must render');
	assert.match(mdx, /<time datetime="2026-12-13">tomorrow<\/time>/);
	const posts = await readFile(join(fixture, 'dist/posts/index.html'), 'utf8');
	const featured = posts.match(/<section aria-labelledby="featured-note">[\s\S]*?<\/section>/)?.[0] ?? '';
	assert.match(featured, /Regression note/);
	assert.doesNotMatch(featured, /md:grid-cols-/);
	assert.match(posts, /<img[^>]+srcset="[^"]+\.webp/);
	console.log('Passed: nested MDX/project/course routes, draft exclusion, no cover, optimized covers.');
	if (browserMode) {
		const { preview } = await import('astro');
		const server = await preview({ root: fixture, server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
		try {
			await new Promise((resolve, reject) => {
				const child = spawn(process.execPath, [join(project, 'node_modules/@playwright/test/cli.js'), 'test', ...process.argv.slice(2).filter((arg) => arg !== '--browser')], {
					cwd: project,
					env: { ...process.env, BROWSER_BASE_URL: `http://127.0.0.1:${server.port}` },
					stdio: 'inherit',
				});
				child.on('error', reject);
				child.on('exit', (code, signal) => code === 0 ? resolve() : reject(new Error(`Browser regression failed (${signal ?? code}).`)));
			});
		} finally {
			await server.stop();
		}
	} else {
		console.log('Passed: single publication category.');
		await rm(join(fixture, 'dist/posts/regression/note/index.html'));
		await assert.rejects(run(process.execPath, checkArgs, { cwd: fixture }), /has no generated detail page/);

		for (const collection of ['posts', 'projects', 'teaching']) {
			await rm(join(fixture, 'src/content', collection), { recursive: true });
			await mkdir(join(fixture, 'src/content', collection));
		}
		await write('src/data/publications.bib', '% Empty library\n');
		// A file with the same path on the site must not make the CDN portrait local.
		await write('public/portrait.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"/>');
		await writeSiteConfig('https://cdn.example.edu/portrait.svg');
		await buildAndCheck();
		const home = await readFile(join(fixture, 'dist/index.html'), 'utf8');
		assert.ok(home.includes('<meta property="og:image" content="https://cdn.example.edu/portrait.svg"'));
		console.log('Passed: empty collections, empty bibliography, and a remote SVG portrait.');

		await writeSiteConfig('/portrait.svg', {
			language: 'th',
			ogImage: '/og-profile.png',
			ogImageWidth: 1200,
			ogImageHeight: 630,
		});
		await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#294652' } })
			.png().toFile(join(fixture, 'public/og-profile.png'));
		await write('src/content/posts/404-notes.md', `---
title: Dated note
description: Thai dates use Buddhist Era years.
publishedAt: 2024-07-12
updatedAt: 2024-07-14
---
The event starts <time datetime="2024-07-15">tomorrow</time>.
`);
		await buildAndCheck();
		const card = await sharp(join(fixture, 'dist/og-profile.png')).metadata();
		assert.deepEqual([card.width, card.height], [1200, 630], 'a site-provided /og-profile.png must be kept');
		await expectInvalidOutput('index.html', html => html.replace(
			'property="og:image" content="https://example.edu/og-profile.png"',
			'property="og:image" content="https://example.edu/portrait.svg"'
		), /should share a raster image/);
		for (const [page, day] of [
			['index.html', '12'],
			['posts/index.html', '12'],
			['posts/404-notes/index.html', '12'],
			['posts/404-notes/index.html', '14'],
		]) {
			await expectInvalidOutput(page, html => html.replace(
				`datetime="2024-07-${day}T`, 'datetime="2024-07-11T'
			), /page shows .* for 2024-07-11/);
		}
		for (const path of ['/404', '/404/', '/404.html']) {
			await expectInvalidOutput('sitemap-0.xml', xml => xml.replace(
				'</urlset>', `<url><loc>https://example.edu${path}</loc></url></urlset>`
			), /404 page should exist/);
		}
		console.log('Passed: authored times, Thai dates, a 404-prefixed slug, and a site-provided social image.');
	}
} finally {
	await rm(fixture, { recursive: true, force: true });
}

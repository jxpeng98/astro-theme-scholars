import { execFile as execFileCallback } from "node:child_process";
import {
	mkdtemp,
	mkdir,
	readFile,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, test } from "vitest";
import {
	isProtectedPath,
	syncTemplateRelease,
} from "../scripts/sync-template-release.mjs";

const execFile = promisify(execFileCallback);

describe("template sync path protection", () => {
	test("protects user-owned content paths", () => {
		const patterns = [
			"site.config.ts",
			"src/data/**",
			"src/content/projects/**",
			"src/content/teaching/**",
			"src/assets/projects/**",
			"src/assets/teaching/**",
			"public/profile.*",
		];

		expect(isProtectedPath("src/data/about.yml", patterns)).toBe(true);
		expect(isProtectedPath("src/data/nested/file.yml", patterns)).toBe(true);
		expect(isProtectedPath("src/content/projects/my-project.md", patterns)).toBe(true);
		expect(isProtectedPath("src/content/teaching/my-course.md", patterns)).toBe(true);
		expect(isProtectedPath("src/assets/projects/cover.png", patterns)).toBe(true);
		expect(isProtectedPath("src/assets/teaching/cover.png", patterns)).toBe(true);
		expect(isProtectedPath("site.config.ts", patterns)).toBe(true);
		expect(isProtectedPath("public/profile.svg", patterns)).toBe(true);
	});

	test("allows template-owned source paths", () => {
		const patterns = [
			"site.config.ts",
			"src/data/**",
			"src/content/projects/**",
			"src/content/teaching/**",
			"public/profile.*",
		];

		expect(isProtectedPath("src/side.config.ts", patterns)).toBe(false);
		expect(isProtectedPath("src/pages/projects.astro", patterns)).toBe(false);
		expect(isProtectedPath("src/lib/projects.ts", patterns)).toBe(false);
		expect(isProtectedPath("public/robots.txt", patterns)).toBe(false);
	});

	test("protects personal post assets and READMEs but not maintainer docs", async () => {
		const config = JSON.parse(
			await readFile(join(process.cwd(), ".template-sync.json"), "utf8"),
		);

		for (const path of ["src/assets/posts/cover.png", "README.md", "README.zh-CN.md"]) {
			expect(isProtectedPath(path, config.protected)).toBe(true);
		}
		for (const path of [
			"docs/superpowers/plans/plan.md",
			"docs/frontend-upgrade-review-2026-09-07.md",
		]) {
			expect(isProtectedPath(path, config.exclude)).toBe(true);
		}
		expect(isProtectedPath("docs/content-authoring.md", config.exclude)).toBe(false);
	});

	test("applies template protections missing from an older downstream config", async () => {
		const root = await mkdtemp(join(tmpdir(), "scholars-sync-union-"));
		const sourceDir = join(root, "source");
		const targetDir = join(root, "target");
		const downstreamConfig = JSON.stringify({
			protected: [".template-sync.json"],
			exclude: [],
		});
		const templateFiles = {
			".template-sync.json": JSON.stringify({
				protected: [".template-sync.json", "src/assets/posts/**"],
				exclude: ["docs/superpowers/**"],
			}),
			"src/assets/posts/cover.png": "template",
			"docs/superpowers/plans/plan.md": "template",
			"docs/content-authoring.md": "template",
		};
		const expected = {
			".template-sync.json": downstreamConfig,
			"src/assets/posts/cover.png": "personal",
			"docs/superpowers/plans/plan.md": null,
			"docs/content-authoring.md": "template",
		};

		try {
			for (const [path, text] of Object.entries(templateFiles)) {
				await mkdir(dirname(join(sourceDir, path)), { recursive: true });
				await writeFile(join(sourceDir, path), text);
			}
			await mkdir(join(targetDir, "src/assets/posts"), { recursive: true });
			await writeFile(join(targetDir, ".template-sync.json"), downstreamConfig);
			await writeFile(join(targetDir, "src/assets/posts/cover.png"), "personal");

			await execFile(process.execPath, [
				join(process.cwd(), "scripts/sync-template-release.mjs"),
				"--source",
				sourceDir,
				"--target",
				targetDir,
				"--config",
				join(targetDir, ".template-sync.json"),
			]);

			for (const [path, text] of Object.entries(expected)) {
				const target = join(targetDir, path);
				if (text === null) {
					await expect(stat(target)).rejects.toMatchObject({ code: "ENOENT" });
				} else {
					expect(await readFile(target, "utf8")).toBe(text);
				}
			}
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test("installs the sync config once, then preserves downstream changes", async () => {
		const root = await mkdtemp(join(tmpdir(), "scholars-sync-config-"));
		const sourceDir = join(root, "source");
		const targetDir = join(root, "target");
		const configPath = ".template-sync.json";

		try {
			await Promise.all([
				mkdir(sourceDir, { recursive: true }),
				mkdir(targetDir, { recursive: true }),
			]);
			await writeFile(join(sourceDir, configPath), "template\n");

			await syncTemplateRelease({
				sourceDir,
				targetDir,
				protectedPaths: [configPath],
				excludedPaths: [],
				obsoletePaths: [],
			});
			expect(await readFile(join(targetDir, configPath), "utf8")).toBe(
				"template\n",
			);

			await writeFile(join(targetDir, configPath), "personal\n");
			await syncTemplateRelease({
				sourceDir,
				targetDir,
				protectedPaths: [configPath],
				excludedPaths: [],
				obsoletePaths: [],
			});
			expect(await readFile(join(targetDir, configPath), "utf8")).toBe(
				"personal\n",
			);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test("preserves migrated collections and covers during a template sync", async () => {
		const root = await mkdtemp(join(tmpdir(), "scholars-content-sync-"));
		const sourceDir = join(root, "source");
		const targetDir = join(root, "target");
		const protectedPaths = [
			"src/content/projects/**",
			"src/content/teaching/**",
			"src/assets/projects/**",
			"src/assets/teaching/**",
		];

		try {
			const paths = [
				"src/content/projects/my-project.md",
				"src/content/teaching/my-course.md",
				"src/assets/projects/cover.png",
				".github/workflows/ci.yml",
				"src/pages/projects.astro",
			];
			await Promise.all(
				paths.flatMap((path) => [
					mkdir(dirname(join(sourceDir, path)), { recursive: true }),
					mkdir(dirname(join(targetDir, path)), { recursive: true }),
				]),
			);
			await Promise.all(
				paths.flatMap((path) => [
					writeFile(join(sourceDir, path), `template ${path}\n`),
					writeFile(join(targetDir, path), `personal ${path}\n`),
				]),
			);

			const configPath = join(root, "template-sync.json");
			await writeFile(
				configPath,
				JSON.stringify({ protected: protectedPaths, exclude: [] }),
			);
			await execFile(process.execPath, [
				join(process.cwd(), "scripts/sync-template-release.mjs"),
				"--source",
				sourceDir,
				"--target",
				targetDir,
				"--config",
				configPath,
				"--protect",
				".github/workflows/**",
			]);

			for (const path of paths.slice(0, -1)) {
				expect(await readFile(join(targetDir, path), "utf8")).toBe(
					`personal ${path}\n`,
				);
			}
			expect(
				await readFile(join(targetDir, "src/pages/projects.astro"), "utf8"),
			).toBe("template src/pages/projects.astro\n");
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test("does not copy demo collections over legacy YAML content", async () => {
		const root = await mkdtemp(join(tmpdir(), "scholars-legacy-content-sync-"));
		const sourceDir = join(root, "source");
		const targetDir = join(root, "target");
		const templateFiles = [
			"src/content/projects/demo.md",
			"src/content/teaching/demo.md",
			"src/assets/projects/demo.png",
			"src/assets/teaching/demo.png",
		];
		const obsoletePath = "src/lib/projects.ts";

		try {
			await Promise.all(
				templateFiles.map(async (path) => {
					await mkdir(dirname(join(sourceDir, path)), { recursive: true });
					await writeFile(join(sourceDir, path), "template demo\n");
				}),
			);
			await mkdir(join(targetDir, "src/data"), { recursive: true });
			await Promise.all([
				writeFile(join(targetDir, "src/data/projects.yml"), "[]\n"),
				writeFile(join(targetDir, "src/data/teaching.yml"), "{}\n"),
			]);
			await mkdir(dirname(join(targetDir, obsoletePath)), { recursive: true });
			await writeFile(join(targetDir, obsoletePath), "obsolete\n");

			const result = await syncTemplateRelease({
				sourceDir,
				targetDir,
				protectedPaths: [],
				excludedPaths: [],
				obsoletePaths: [obsoletePath],
			});

			expect(result.legacyContentDetected).toBe(true);
			expect(result.removed).toBe(1);
			for (const path of templateFiles) {
				await expect(stat(join(targetDir, path))).rejects.toMatchObject({
					code: "ENOENT",
				});
			}
			await expect(stat(join(targetDir, obsoletePath))).rejects.toMatchObject({
				code: "ENOENT",
			});
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	test("migrates the legacy configuration without changing personal values", async () => {
		const root = await mkdtemp(join(tmpdir(), "scholars-sync-"));
		const sourceDir = join(root, "source");
		const targetDir = join(root, "target");
		const shim = 'export { default } from "../site.config";\n';

		try {
			await Promise.all([
				mkdir(join(sourceDir, "src"), { recursive: true }),
				mkdir(join(targetDir, "src/content"), { recursive: true }),
				mkdir(join(targetDir, "public"), { recursive: true }),
			]);
			await Promise.all([
				writeFile(join(sourceDir, "src/side.config.ts"), shim),
				writeFile(join(sourceDir, "template.txt"), "updated\n"),
				writeFile(
					join(targetDir, "src/side.config.ts"),
					`import type { SiteConfig } from './types/config';

export const siteConfig: SiteConfig = {
	author: "Personal Scholar",
};

export default siteConfig;
`,
				),
				writeFile(join(targetDir, "public/robots.txt"), "legacy\n"),
				writeFile(join(targetDir, "src/content/config.ts"), "legacy\n"),
			]);

			const result = await syncTemplateRelease({
				sourceDir,
				targetDir,
				protectedPaths: ["site.config.ts", "src/side.config.ts"],
				excludedPaths: [],
				obsoletePaths: [],
			});

			expect(result.migratedLegacyConfig).toBe(true);
			const migratedConfig = await readFile(
				join(targetDir, "site.config.ts"),
				"utf8",
			);
			expect(migratedConfig).toContain('author: "Personal Scholar"');
			expect(migratedConfig).toContain("defineSiteConfig({");
			expect(
				await readFile(join(targetDir, "src/side.config.ts"), "utf8"),
			).toBe(shim);
			await expect(stat(join(targetDir, "public/robots.txt"))).rejects.toMatchObject({
				code: "ENOENT",
			});
			await expect(
				stat(join(targetDir, "src/content/config.ts")),
			).rejects.toMatchObject({ code: "ENOENT" });
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});

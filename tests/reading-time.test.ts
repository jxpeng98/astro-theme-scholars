import { describe, expect, test } from "vitest";
import { getReadingTimeMinutes } from "../src/lib/reading-time";

describe("getReadingTimeMinutes", () => {
	test("returns at least one minute for short content", () => {
		expect(getReadingTimeMinutes("short note")).toBe(1);
	});

	test("rounds up long content", () => {
		const text = Array.from({ length: 201 }, (_, index) => `word${index}`).join(" ");
		expect(getReadingTimeMinutes(text)).toBe(2);
	});

	test("handles whitespace-only content", () => {
		expect(getReadingTimeMinutes("   \n\t  ")).toBe(1);
	});

	test("reads CJK characters at 300 per minute", () => {
		expect(getReadingTimeMinutes("汉".repeat(3000))).toBe(10);
		expect(getReadingTimeMinutes("かなカナ한글".repeat(100))).toBe(2);
	});

	test("adds CJK characters and words in mixed text", () => {
		const words = Array.from({ length: 200 }, (_, index) => `word${index}`).join(" ");
		expect(getReadingTimeMinutes(`${"研究".repeat(145)}，${words}。`)).toBe(2);
	});
});

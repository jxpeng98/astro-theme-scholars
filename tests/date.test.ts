import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { formatDate } from "../src/lib/date";

describe("formatDate", () => {
	beforeAll(() => vi.stubEnv("TZ", "America/Los_Angeles"));
	afterAll(() => vi.unstubAllEnvs());

	test("keeps the calendar date in timezones behind UTC", () => {
		const date = new Date("2024-07-12");
		expect(date.getDate()).toBe(11);
		expect(formatDate(date, "en")).toBe("Jul 12, 2024");
	});

	test("follows the configured language", () => {
		expect(formatDate(new Date("2024-07-12"), "zh-CN")).toBe("2024年7月12日");
	});

	test("falls back to English for an invalid language tag", () => {
		expect(formatDate(new Date("2024-07-12"), "zh_CN")).toBe("Jul 12, 2024");
	});
});

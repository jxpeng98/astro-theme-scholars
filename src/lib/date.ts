const options: Intl.DateTimeFormatOptions = {
	year: "numeric",
	month: "short",
	day: "numeric",
	timeZone: "UTC",
};

// Content dates are UTC midnights; formatting in local time shifts them west of UTC.
export function formatDate(date: Date, locale: string): string {
	try {
		return date.toLocaleDateString(locale, options);
	} catch {
		return date.toLocaleDateString("en", options);
	}
}

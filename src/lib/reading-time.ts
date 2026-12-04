const cjkCharacter = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}\uFF00-\uFFEF]/gu;

export function getReadingTimeMinutes(
	text: string,
	wordsPerMinute = 200,
	charactersPerMinute = 300,
): number {
	const characters = text.match(cjkCharacter)?.length ?? 0;
	const words = text.replace(cjkCharacter, " ").split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.ceil(words / wordsPerMinute + characters / charactersPerMinute));
}

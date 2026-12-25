const stopWords = new Set([
  "a", "an", "the", "and", "or", "for", "with", "without", "to", "of", "in", "on",
  "i", "my", "me", "you", "please", "find", "show", "give", "recommend", "recommendations",
  "best", "good", "some", "any", "what", "which", "are", "is", "can", "watch",
  "site", "sites", "stream", "streaming", "website", "websites", "platform", "platforms",
  "no", "ads", "ad", "free", "login", "sign", "up", "required", "require", "more", "other",
]);

const relatedWords: Record<string, string[]> = {
  movie: ["movie", "movies", "film", "films"],
  movies: ["movie", "movies", "film", "films"],
  film: ["movie", "movies", "film", "films"],
  films: ["movie", "movies", "film", "films"],
  sport: ["sport", "sports"],
  sports: ["sport", "sports"],
  soccer: ["soccer", "football"],
  football: ["football", "soccer"],
};

function termsFrom(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words
    .filter((word) => word.length >= 2 && !stopWords.has(word))
    .flatMap((word) => relatedWords[word] ?? [word]))].slice(0, 12);
}

export function recommendationIntent(message: string, history: { role: string; text: string }[]) {
  const current = termsFrom(message);
  const previous = history.filter((entry) => entry.role === "user").at(-1)?.text ?? "";
  const context = current.length <= 2 ? termsFrom(previous) : [];
  return {
    current,
    context,
    noAds: /\b(no ads|ad[ -]?free|without ads)\b/i.test(message),
    noLogin: /\b(no login|without (?:a )?(?:login|sign[ -]?up)|no sign[ -]?up)\b/i.test(message),
  };
}

export type RecommendationIntent = ReturnType<typeof recommendationIntent>;

export function scoreRecommendation(
  site: { name: string; url: string; category?: { name?: string; slug?: string } | null;
    tags?: string[]; quality?: string; ads?: string; requiresLogin?: boolean; verified?: boolean },
  intent: RecommendationIntent,
): number {
  const fields = [
    [site.category?.name ?? "", 5], [site.category?.slug ?? "", 5],
    [site.name, 4], [site.url, 2], [(site.tags ?? []).join(" "), 3], [site.quality ?? "", 3],
  ] as const;
  const match = (terms: string[]) => terms.reduce((sum, term) =>
    sum + fields.reduce((weight, [value, points]) => weight + (value.toLowerCase().includes(term) ? points : 0), 0), 0);
  return match(intent.current) * 3 + match(intent.context) +
    (intent.noAds && site.ads === "none" ? 5 : 0) +
    (intent.noLogin && site.requiresLogin === false ? 5 : 0) +
    (site.verified ? 1 : 0);
}

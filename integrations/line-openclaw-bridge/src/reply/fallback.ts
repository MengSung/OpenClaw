const DEFAULT_FALLBACK_TEXT = "系統忙碌中，請稍後再試。";

export function fallbackText(configured?: string): string {
  return configured && configured.length > 0
    ? configured
    : DEFAULT_FALLBACK_TEXT;
}

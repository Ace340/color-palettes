/**
 * Helpers for legacy locale-prefixed URLs.
 *
 * The site uses next-intl's `localePrefix: "as-needed"` strategy (ADR-0002):
 * the default locale (en) is served at `/` with no prefix and Spanish at
 * `/es`. Despite that, `/en`-prefixed URLs exist in the wild — users type or
 * share them manually — and Google Search Console found them. next-intl
 * answers those with a 307 (temporary), which tells search engines to keep
 * re-crawling the variant instead of consolidating it into the canonical
 * root.
 *
 * This module computes the unprefixed target so the proxy can upgrade the
 * redirect to 308 (permanent) and let Google consolidate link signals in one
 * hop.
 *
 * Pure functions only — shared between the proxy and tests.
 */

/**
 * Strips the default-locale prefix from a pathname.
 *
 * Returns `/` for the bare prefix (`/en`), the remaining path for nested
 * prefixed paths (`/en/foo` → `/foo`), or `null` when the pathname doesn't
 * carry the prefix (`/`, `/es`, `/share`, …). Matching is exact: `/enabc` is
 * not treated as prefixed.
 *
 * The returned value has no trailing slash; the query string is intentionally
 * not handled here — the caller preserves it via the cloned request URL.
 */
export function stripLocalePrefix(
  pathname: string,
  defaultLocale: string
): string | null {
  const prefix = `/${defaultLocale}`;

  if (pathname === prefix) return "/";
  if (pathname.startsWith(`${prefix}/`)) return pathname.slice(prefix.length);

  return null;
}

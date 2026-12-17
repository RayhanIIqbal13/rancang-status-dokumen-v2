/**
 * Normalize Laravel paginator URLs to same-origin relative path + query string
 * so Inertia navigation never triggers HTTP/HTTPS mixed-content blocks behind reverse proxies.
 */
export function normalizePaginationUrl(rawUrl: string): string {
    try {
        const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');

        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return rawUrl.replace(/^http:\/\//i, 'https://');
    }
}

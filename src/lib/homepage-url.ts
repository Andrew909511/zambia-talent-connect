// Copied links can carry invisible formatting marks as a spurious home path.
// Only repair that path; genuine missing pages must retain their 404 response.
export function homepageRedirect(url: string, method: string): string | null {
  if (method !== "GET" && method !== "HEAD") return null;
  const parsed = new URL(url);
  let path: string;
  try {
    path = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  if (path === "/" || !/[\u200B-\u200F\u2060\uFEFF]/u.test(path)) return null;
  if (path.replace(/[\u200B-\u200F\u2060\uFEFF]/gu, "") !== "/") return null;
  return `/${parsed.search}`;
}
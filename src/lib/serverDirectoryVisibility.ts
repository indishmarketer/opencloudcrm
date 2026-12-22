// Public discovery approved by the owner on 2026-12-22: crawlable, indexed, in the sitemap.
export const SERVER_DIRECTORY_PUBLIC_DISCOVERY = true;

export function isServerDirectoryPreview(path: string): boolean {
  return !SERVER_DIRECTORY_PUBLIC_DISCOVERY && /^\/servers(?:[/?#]|$)/.test(path);
}

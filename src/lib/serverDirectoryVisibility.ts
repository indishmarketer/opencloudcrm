// Keep the directory available by direct link while its design is in review.
// Change this only when the owner approves public discovery.
export const SERVER_DIRECTORY_PUBLIC_DISCOVERY = false;

export function isServerDirectoryPreview(path: string): boolean {
  return !SERVER_DIRECTORY_PUBLIC_DISCOVERY && /^\/servers(?:[/?#]|$)/.test(path);
}

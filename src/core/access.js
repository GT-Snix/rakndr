// Can the pet get onto pages? Firefox lets people switch off site access for
// an extension; then the pet and the Shorts question quietly stop working.
// Pages use this to notice and offer to fix it.

export const ALL_SITES = { origins: ["<all_urls>"] };

export async function canSeePages() {
  try {
    return await chrome.permissions.contains(ALL_SITES);
  } catch {
    return true; // can't tell; don't nag
  }
}

// Must be called from a click.
export function askForPages() {
  return chrome.permissions.request(ALL_SITES).catch(() => false);
}

export function getGisPortalUrl(): string | null {
  const configuredUrl = process.env.EXPO_PUBLIC_GIS_PORTAL_URL?.trim();
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function getAppwriteOrigin(): string | null {
  const configuredUrl = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT?.trim();
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

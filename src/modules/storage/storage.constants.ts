export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type PhotoType = (typeof PHOTO_TYPES)[number];
export const PHOTO_EXTENSIONS: Record<PhotoType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
export const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MiB
// Every photo gets a new key, so browsers and the CDN may cache it forever.
export const PHOTO_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const DEFAULT_AVATAR_KEY = 'avatars/default.png';

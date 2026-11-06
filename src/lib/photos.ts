import { PHOTO_BUCKET } from '@/photos/commons';

/** Public URL of an athlete photo stored in Supabase Storage. */
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  return `${base}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

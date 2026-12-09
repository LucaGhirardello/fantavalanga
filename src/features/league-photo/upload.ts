// League photo (Luca, 09/12/2026): same steps as the team photo (pick, square 512×512 JPEG),
// uploaded into the league's folder of the public bucket "foto-leghe"; only the league's
// admin may (supabase/migrations/20261209090000_league_photo.sql).

import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

export const LEAGUE_PHOTO_BUCKET = 'foto-leghe';

/** Uploads the photo of a league and saves its address on the league; returns the address. */
export async function uploadLeaguePhoto(leagueId: number, photo: Blob, previousUrl: string | null): Promise<string> {
  // A new file name each time, so phones do not keep showing the old picture.
  const path = `${leagueId}/${Date.now().toString(36)}.jpg`;
  const body = Platform.OS === 'web' ? photo : await photo.arrayBuffer();
  const upload = await supabase.storage.from(LEAGUE_PHOTO_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (upload.error) throw new Error(upload.error.message);
  const url = supabase.storage.from(LEAGUE_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  const saved = await supabase.rpc('set_league_photo', { p_league_id: leagueId, p_url: url });
  if (saved.error) {
    await removeFile(url);
    throw new Error(saved.error.message);
  }
  await removeFile(previousUrl);
  return url;
}

/** Takes the photo off the league and deletes the file. */
export async function removeLeaguePhoto(leagueId: number, url: string | null) {
  const saved = await supabase.rpc('set_league_photo', { p_league_id: leagueId, p_url: null });
  if (saved.error) throw new Error(saved.error.message);
  await removeFile(url);
}

/** Every photo file of a league (when its admin deletes the account). */
export async function removeLeaguePhotoFiles(leagueId: number) {
  const listed = await supabase.storage.from(LEAGUE_PHOTO_BUCKET).list(String(leagueId), { limit: 100 });
  const files = (listed.data ?? []).map((f) => `${leagueId}/${f.name}`);
  if (files.length > 0) await supabase.storage.from(LEAGUE_PHOTO_BUCKET).remove(files);
}

async function removeFile(url: string | null) {
  const path = url?.split(`/${LEAGUE_PHOTO_BUCKET}/`)[1];
  if (path) await supabase.storage.from(LEAGUE_PHOTO_BUCKET).remove([path]);
}

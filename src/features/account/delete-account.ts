import { PHOTO_BUCKET } from '@/features/team-photo/upload';
import { supabase } from '@/lib/supabase';

/**
 * Deletes the signed-in user's account (L3, required by Apple and Google): first the team
 * photo files (Storage is not reached by the database), then the account with everything
 * linked to it (teams, lineups, points, leagues created, memberships, notifications), then
 * signs out on this device.
 */
export async function deleteMyAccount(teamIds: number[]) {
  for (const id of teamIds) {
    const listed = await supabase.storage.from(PHOTO_BUCKET).list(String(id), { limit: 100 });
    const files = (listed.data ?? []).map((f) => `${id}/${f.name}`);
    if (files.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(files);
  }
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);
  // The account no longer exists: only this device's session is left to forget.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
}

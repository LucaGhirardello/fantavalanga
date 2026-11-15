// Team photo (SPEC 5b, A8 of 16/11): picked from the gallery or the camera, cut
// square, made 512×512 (JPEG, well under the 2 MB limit) and uploaded into the
// team's folder of the public bucket "foto-squadre".

import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

import { centerSquare } from './initials';

export { centerSquare, teamInitials } from './initials';

export const PHOTO_BUCKET = 'foto-squadre';
export const PHOTO_SIZE = 512;
const MAX_BYTES = 2 * 1024 * 1024;

export type PhotoSource = 'library' | 'camera';

/** Lets the user pick a photo; null when they change their mind. */
export async function pickPhoto(source: PhotoSource): Promise<ImagePicker.ImagePickerAsset | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('camera_denied');
  }
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? null : (result.assets[0] ?? null);
}

/** Square 512×512 JPEG of the picked photo (the middle square if it was not cropped). */
export async function squarePhoto(asset: ImagePicker.ImagePickerAsset): Promise<Blob> {
  const context = ImageManipulator.ImageManipulator.manipulate(asset.uri);
  if (asset.width !== asset.height) context.crop(centerSquare(asset.width, asset.height));
  context.resize({ width: PHOTO_SIZE, height: PHOTO_SIZE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
  const blob = await (await fetch(saved.uri)).blob();
  if (blob.size > MAX_BYTES) throw new Error('too_big');
  return blob;
}

/** Uploads the photo of a team and saves its address on the team; returns the address. */
export async function uploadTeamPhoto(teamId: number, photo: Blob, previousUrl: string | null): Promise<string> {
  // A new file name each time, so phones do not keep showing the old picture.
  const path = `${teamId}/${Date.now().toString(36)}.jpg`;
  const body = Platform.OS === 'web' ? photo : await photo.arrayBuffer();
  const upload = await supabase.storage.from(PHOTO_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (upload.error) throw new Error(upload.error.message);
  const url = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  const saved = await supabase.from('teams').update({ foto_url: url }).eq('id', teamId);
  if (saved.error) throw new Error(saved.error.message);
  await removeFile(previousUrl);
  return url;
}

/** Takes the photo off the team and deletes the file. */
export async function removeTeamPhoto(teamId: number, url: string | null) {
  const saved = await supabase.from('teams').update({ foto_url: null }).eq('id', teamId);
  if (saved.error) throw new Error(saved.error.message);
  await removeFile(url);
}

async function removeFile(url: string | null) {
  const path = url?.split(`/${PHOTO_BUCKET}/`)[1];
  if (path) await supabase.storage.from(PHOTO_BUCKET).remove([path]);
}


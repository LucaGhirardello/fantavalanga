import { Stack } from 'expo-router';

import { Message } from '@/components/screen';
import { strings } from '@/constants/strings';
import { useIsAdmin } from '@/features/admin/use-is-admin';

// Admin section: visible only to admins (the database rejects writes from anyone else anyway).
export default function AdminLayout() {
  const admin = useIsAdmin();
  if (admin === null) return <Message />;
  if (!admin) return <Message text={strings.admin.notAdmin} />;
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: strings.admin.title }} />
      <Stack.Screen name="jury" options={{ title: strings.admin.quickJury }} />
      <Stack.Screen name="races" options={{ title: strings.admin.races }} />
      <Stack.Screen name="race" options={{ title: strings.admin.races }} />
      <Stack.Screen name="race-edit" options={{ title: strings.admin.raceEdit.titleEdit }} />
      <Stack.Screen name="race-csv" options={{ title: strings.admin.csv.title }} />
      <Stack.Screen name="catalog" options={{ title: strings.admin.catalog }} />
      <Stack.Screen name="athletes" options={{ title: strings.admin.athletes }} />
      <Stack.Screen name="runs" options={{ title: strings.admin.runs }} />
      <Stack.Screen name="presets" options={{ title: strings.admin.presetsLink }} />
      <Stack.Screen name="photos" options={{ title: strings.admin.photosLink }} />
      <Stack.Screen name="teams" options={{ title: strings.admin.teamsLink }} />
      <Stack.Screen name="feedback" options={{ title: strings.admin.feedbackLink }} />
      <Stack.Screen name="reports" options={{ title: strings.admin.reportsLink }} />
    </Stack>
  );
}

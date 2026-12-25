import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';

const t = strings.legal;

/** How to delete one's account and data (public: required by Facebook Login). */
export default function DataDeletionScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">{t.deletionTitle}</ThemedText>
      {t.deletion.map((line) => (
        <ThemedText key={line} type="small">
          {line}
        </ThemedText>
      ))}
      <ThemedText type="small">{t.backups}</ThemedText>
    </Screen>
  );
}

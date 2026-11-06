import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';

const t = strings.legal;

/** Privacy notice (public: required by Facebook Login and useful anyway). */
export default function PrivacyScreen() {
  return (
    <Screen>
      <ThemedText type="subtitle">{t.privacyTitle}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t.updated}
      </ThemedText>
      {t.privacy.map((section) => (
        <View key={section.title} style={{ gap: 6 }}>
          <ThemedText type="smallBold">{section.title}</ThemedText>
          {section.text.map((line) => (
            <ThemedText key={line} type="small">
              {line}
            </ThemedText>
          ))}
        </View>
      ))}
    </Screen>
  );
}

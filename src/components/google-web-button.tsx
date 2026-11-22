import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { renderGoogleButton } from '@/lib/google-web';

/** Google's own "Continua con Google" button (web only; see src/lib/google-web.ts). */
export function GoogleWebButton({ onError }: { onError: () => void }) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!el || width === 0) return;
    renderGoogleButton(el, width, onError).catch(onError);
  }, [width, onError]);
  return <View ref={box} style={styles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} />;
}

const styles = StyleSheet.create({
  box: {
    minHeight: 44,
    alignItems: 'center',
  },
});

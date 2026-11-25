import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { renderGoogleButton } from '@/lib/google-web';

/** Google's own "Continua con Google" button (web only; see src/lib/google-web.ts). */
export function GoogleWebButton({ onError, client }: { onError: () => void; /** Another Supabase client (the app sign-in page). */ client?: SupabaseClient }) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!el || width === 0) return;
    renderGoogleButton(el, width, onError, client).catch(onError);
  }, [width, onError, client]);
  return <View ref={box} style={styles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} />;
}

const styles = StyleSheet.create({
  box: {
    minHeight: 44,
    alignItems: 'center',
  },
});

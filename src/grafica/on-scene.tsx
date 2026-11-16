import { StyleSheet, View } from 'react-native';

import { Glass } from './glass';
import { SceneBackdrop } from './scene-backdrop';
import { useScene } from './scene-context';

/**
 * A whole screen over this week's scene, outside the tabs (login, /prova; Luca, 16/11):
 * the scene behind, white text and glass cards on top, as in the tabs.
 */
export function OnScene({ children }: { children: React.ReactNode }) {
  const scene = useScene();
  return (
    <View style={styles.fill}>
      <SceneBackdrop shade={0.3} />
      <Glass tint={scene.info.glass}>{children}</Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});

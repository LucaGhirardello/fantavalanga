import { memo } from 'react';
import { type StyleProp, type ViewStyle, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

interface Props {
  /** A whole SVG document (see svgDoc). */
  xml: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Shows an SVG drawing of the illustrated style (phone apps: react-native-svg). */
export const Illustration = memo(function Illustration({ xml, style, accessibilityLabel }: Props) {
  return (
    <View style={style} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityLabel ? 'image' : undefined}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
});

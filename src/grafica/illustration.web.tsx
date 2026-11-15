import { createElement, memo } from 'react';
import { type StyleProp, type ViewStyle, View } from 'react-native';

interface Props {
  /** A whole SVG document (see svgDoc). */
  xml: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

// On the web the browser draws the SVG itself: exact, fast, and the animated
// files (SMIL, like the rolling snowball) move as they are.
const fill = { width: '100%', height: '100%', display: 'flex' };

/** Shows an SVG drawing of the illustrated style. */
export const Illustration = memo(function Illustration({ xml, style, accessibilityLabel }: Props) {
  const sized = xml.replace('<svg ', '<svg width="100%" height="100%" ');
  return (
    <View style={style} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityLabel ? 'image' : undefined}>
      {createElement('div', { style: fill, 'aria-hidden': true, dangerouslySetInnerHTML: { __html: sized } })}
    </View>
  );
});

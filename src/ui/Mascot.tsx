import { Image, StyleSheet } from 'react-native';

const pip = require('../../assets/pip.png');

export function Mascot({ size }: { size: number }) {
  return (
    <Image
      source={pip}
      resizeMode="contain"
      style={[styles.pip, { width: size, height: size }]}
      accessible
      accessibilityLabel="Pip, a purple axolotl holding a gold star"
    />
  );
}

const styles = StyleSheet.create({ pip: { flexShrink: 0 } });

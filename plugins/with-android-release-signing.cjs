const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    const previewSigning = 'braingain.previewSigning';
    const { contents, language } = mod.modResults;
    if (contents.includes(previewSigning)) return mod;

    const debugSignedRelease = /^(\s*release \{(?:\r?\n[ \t]*\/\/[^\r\n]*)*)\r?\n([ \t]*)signingConfig signingConfigs\.debug\r?$/m;
    if (language !== 'groovy' || !debugSignedRelease.test(contents)) {
      throw new Error('Review BrainGain release signing for the updated Expo Android template.');
    }

    mod.modResults.contents = contents.replace(
      debugSignedRelease,
      (_, release, indent) => `${release}\n${indent}if (findProperty('${previewSigning}') == 'true') {\n` +
        `${indent}    signingConfig signingConfigs.debug\n${indent}}`,
    );
    return mod;
  });
};

const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withWindowsCmakePaths(config) {
  return withAppBuildGradle(config, (mod) => {
    const marker = '-DCMAKE_OBJECT_PATH_MAX=240';
    const { contents, language } = mod.modResults;
    if (language !== 'groovy' || contents.includes(marker)) return mod;

    // Ninja on Windows cannot stat deeply nested React Native codegen object files.
    mod.modResults.contents = contents.replace(
      '    defaultConfig {',
      `    defaultConfig {
        if (System.getProperty('os.name').startsWith('Windows')) {
            externalNativeBuild {
                cmake {
                    arguments '${marker}'
                }
            }
        }`,
    );
    return mod;
  });
};

// Android splash: a solid background colour (studio indigo, ADR 0006) instead
// of the template's white + placeholder logo. Android 12+ draws the app icon
// centred on it. Replace when the logo arrives (W25), or move to the
// expo-splash-screen plugin if that dependency is added.
const { AndroidConfig, withAndroidColors, withAndroidStyles } = require('expo/config-plugins');

const COLOR_NAME = 'splashscreen_background';
const SPLASH_THEME = { name: 'Theme.App.SplashScreen', parent: 'AppTheme' };

function withSplashBackground(config, { color }) {
  config = withAndroidColors(config, (c) => {
    c.modResults = AndroidConfig.Colors.assignColorValue(c.modResults, {
      name: COLOR_NAME,
      value: color,
    });
    return c;
  });
  config = withAndroidStyles(config, (c) => {
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
      add: true,
      name: 'android:windowBackground',
      value: `@color/${COLOR_NAME}`,
      parent: SPLASH_THEME,
    });
    return c;
  });
  return config;
}

module.exports = withSplashBackground;

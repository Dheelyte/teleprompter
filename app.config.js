// Per-profile Android size settings layered on app.json (APP_VARIANT comes from eas.json).
// See docs/decisions/0006-android-app-size.md.
const ARM_ONLY = ['arm64-v8a', 'armeabi-v7a'];

module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT ?? 'development';
  const isDev = variant === 'development';

  const plugins = config.plugins.map((entry) => {
    if (!Array.isArray(entry) || entry[0] !== 'expo-build-properties') return entry;
    const [name, props] = entry;
    return [
      name,
      {
        ...props,
        android: {
          ...props.android,
          // Development builds keep the x86 slices so they run on emulators (Maestro).
          ...(isDev ? {} : { buildArchs: ARM_ONLY }),
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // The preview APK is side-loaded, so compress native libraries inside it.
          // Store builds are app bundles: Google Play compresses and splits them per device.
          ...(variant === 'preview' ? { useLegacyPackaging: true } : {}),
          extraProguardRules: [
            '# Nitro (VisionCamera, NitroImage) looks up these classes from C++ via JNI.',
            '-keep class com.margelo.nitro.** { *; }',
          ].join('\n'),
        },
      },
    ];
  });

  return { ...config, plugins };
};

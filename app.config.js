const { version } = require('./package.json');
const startup = require('./app/startup/startupConfig.json');

// Keep the existing app.json settings; releases update the version in one place.
module.exports = ({ config }) => ({ ...config, version,
  plugins: (config.plugins || []).map(plugin => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen'
    ? [plugin[0], { ...plugin[1], image: startup.light.image, backgroundColor: startup.light.background,
        imageWidth: startup.androidImageWidth,
        dark: { image: startup.dark.image, backgroundColor: startup.dark.background },
        ios: { ...plugin[1]?.ios, imageWidth: startup.iosImageWidth },
        android: { ...plugin[1]?.android, imageWidth: startup.androidImageWidth },
      }] : plugin).concat(process.env.EAS_BUILD_PROFILE === 'development' ? ['./plugins/withLocalDevelopmentNetwork'] : []),
  extra: { ...config.extra,
    // EAS_BUILD_PROFILE is build-time only; embed a bounded, non-secret label.
    monitoringBuildProfile: ['production', 'testflight', 'beta', 'preview', 'development', 'test', 'testing', 'staging']
      .includes(process.env.EAS_BUILD_PROFILE) ? process.env.EAS_BUILD_PROFILE : null,
    // Internal APKs and development builds must not advertise incompatible Play installs.
    updateChannel: process.env.EXPO_PUBLIC_UPDATE_CHANNEL ||
      (process.env.EAS_BUILD_PROFILE === 'production' ? 'google_play' : null),
  },
  ...(process.env.GOOGLE_SERVICES_JSON ? {
    android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON },
  } : {}),
});

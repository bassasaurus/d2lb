const { version } = require('./package.json');

// Keep the existing app.json settings; releases update the version in one place.
module.exports = ({ config }) => ({ ...config, version,
  android: { ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
});

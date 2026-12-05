const { version } = require('./package.json');

// Keep the existing app.json settings; releases update the version in one place.
module.exports = ({ config }) => ({ ...config, version,
  ...(process.env.GOOGLE_SERVICES_JSON ? {
    android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON },
  } : {}),
});

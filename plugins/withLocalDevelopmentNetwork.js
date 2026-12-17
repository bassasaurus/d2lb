const { withAndroidManifest, withDangerousMod, withGradleProperties } = require('@expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// Development APKs use the upload key for OAuth. Permit HTTP only to the
// simulator/loopback hosts used by Metro and local Django, never remote hosts.
const networkPolicy = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">10.0.2.2</domain>
  </domain-config>
</network-security-config>
`;
module.exports = function withLocalDevelopmentNetwork(config) {
  config = withGradleProperties(config, next => {
    const key = 'org.gradle.jvmargs';
    const value = '-Xmx4g -XX:MaxMetaspaceSize=1536m';
    const existing = next.modResults.find(item => item.type === 'property' && item.key === key);
    if (existing) existing.value = value;
    else next.modResults.push({ type: 'property', key, value });
    return next;
  });
  config = withAndroidManifest(config, next => {
    next.modResults.manifest.application[0].$['android:networkSecurityConfig'] = '@xml/local_development_network';
    return next;
  });
  return withDangerousMod(config, ['android', async next => {
    const directory = path.join(next.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, 'local_development_network.xml'), networkPolicy);
    return next;
  }]);
};

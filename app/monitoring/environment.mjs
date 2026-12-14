// Keep test telemetry searchable without disabling release error collection.
export function monitoringRuntime({ development = false, expoGo = false, platform,
  isDevice, buildProfile, channel } = {}) {
  const nativeSimulator = ['ios', 'android'].includes(platform) && isDevice === false;
  const buildKinds = [buildProfile, channel];
  let environment = 'production';
  if (development || expoGo) environment = 'development';
  else if (nativeSimulator) environment = 'simulator';
  else if (buildKinds.some(value => ['development', 'preview', 'test', 'testing', 'staging'].includes(value))) environment = 'test';
  else if (buildKinds.some(value => ['beta', 'testflight'].includes(value))) environment = 'beta';
  return { enabled: !development && !expoGo, environment };
}

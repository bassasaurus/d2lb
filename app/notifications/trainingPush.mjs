// Only opaque event IDs are accepted. Django resolves recipients and destinations.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function trainingEventId(data) {
  return data?.type === 'training' && typeof data.event_id === 'string' && uuid.test(data.event_id) ? data.event_id : null;
}

export function allowedDestination(value) {
  if (!value || !['Training', 'Instructor Records'].includes(value.area)) return null;
  const screens = ['TrainingHome', 'InstructorSign', 'LessonRecord', 'GroundRecord', 'EndorsementRecord'];
  if (!screens.includes(value.screen) || !value.params || typeof value.params !== 'object' || Array.isArray(value.params)) return null;
  return { screen: 'MainDrawer', params: { screen: value.area, params: { screen: value.screen, params: value.params } } };
}

export async function registerTrainingPush({ notifications, projectId, iosSimulator = false, requestPermission = false, current, register, unregister }) {
  let permission = await notifications.getPermissionsAsync();
  const allowed = value => value.granted || (notifications.IosAuthorizationStatus?.PROVISIONAL !== undefined && value.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL);
  if (!allowed(permission) && requestPermission && permission.canAskAgain !== false) permission = await notifications.requestPermissionsAsync();
  if (!current()) return 'cancelled';
  if (!allowed(permission)) {
    await unregister();
    return permission.canAskAgain === false ? 'denied' : 'off';
  }
  if (!projectId) throw new Error('Push project is not configured.');
  // Simulators have no embedded provisioning profile, so Expo cannot infer
  // their sandbox environment. Real devices retain native profile detection.
  const token = (await notifications.getExpoPushTokenAsync({ projectId, ...(iosSimulator ? { development: true } : {}) })).data;
  if (!current()) return 'cancelled';
  await register(token);
  return current() ? 'enabled' : 'cancelled';
}

export function createTrainingPushOpener({ current, ready, resolve, navigate, changed, unavailable, consumed = () => {} }) {
  let pending = null, running = false, disposed = false;
  const opened = new Set();
  async function flush() {
    if (disposed || running || !pending || !current() || !ready()) return;
    const id = pending;
    running = true;
    try {
      const result = await resolve(id);
      if (disposed || !current() || pending !== id || !ready()) return;
      const target = allowedDestination(result.destination);
      if (!target) throw new Error('Unsupported notification destination.');
      navigate(target);
      changed();
      opened.add(id);
      pending = null;
      consumed(id);
    } catch (error) {
      if (!disposed && current() && pending === id && [403, 404, 410].includes(error.response?.status)) {
        pending = null; opened.add(id); unavailable(); consumed(id);
      }
      // Connection interruptions retain the event for foreground/reconnect retry.
    } finally {
      running = false;
      if (pending && pending !== id) void flush();
    }
  }
  return {
    accept(data) { const id = trainingEventId(data); if (!id || opened.has(id)) return; pending = id; void flush(); },
    flush,
    dispose() { disposed = true; pending = null; },
  };
}

"""Ordered server assertions and network transitions for each screen scenario.

Each tuple is (checkpoint name, expected database state, online or unchanged).
"""
CREATE_STEPS = [
    ('offline', 'empty', False),
    ('saved-offline', 'empty', None),
    ('reconnect', 'empty', True),
    ('synced', 'original', None),
    ('refreshed', 'original', None),
]

CONFLICT_STEPS = [
    ('signed-in', 'empty', None),
    ('conflict-flight-synced', 'original', False),
    ('edited-offline', 'stage-server-conflict', True),
    ('conflict-detected', 'server-conflict', None),
]

ANDROID_SYNC_RECOVERY = (
    'android-sync-lost-response', 'android-keep-server-conflict', 'android-keep-device-conflict',
)

SCENARIOS = {
    'ios-refactor-workflows': [
        ('refactor-ready', 'refactor-empty', None),
        ('refactor-draft', 'refactor-empty', None),
        ('refactor-flight', 'refactor-flight', None),
        ('refactor-request', 'refactor-request', None),
        ('refactor-signed', 'refactor-signed', None),
        ('refactor-accounts', 'refactor-signed', None),
        ('refactor-large-text', 'refactor-signed', None),
    ],
    'ios-training-visual': [('training-ready','training-ready',None),('training-confirmed','training-confirmed',None),('training-accessibility','training-accessibility',None)],
    'ios-ground-replacement': [('training-ready','training-ready',None),('training-confirmed','training-confirmed',None),('ground-signed','training-ground-signed',None),('ground-replacement-pending','training-ground-replacement-pending',None),('ground-replaced','training-ground-replaced',None),('ground-pdf-reviewed','training-ground-replaced',None)],
    'ios-training-offline': [('training-ready','training-ready',None),('training-confirmed','training-confirmed',None),('ground-offline','training-ground-pending',False),('ground-queued','training-ground-pending',None),('ground-reconnect','training-ground-pending',True),('ground-signed','training-ground-signed',None),('ground-rechecked','training-ground-signed',None)],
    'ios-training-accessibility': [('training-ready','training-ready',None),('training-confirmed','training-confirmed',None),('training-accessibility','training-accessibility',None)],
    'android-training-parity': [('training-ready','training-ready',None),('training-confirmed','training-confirmed',None),('ground-signed','training-ground-signed',None)],
    'ios-training-parity': [('training-ready','training-ready',None),('training-confirmed','training-confirmed',None),('ground-signed','training-ground-signed',None)],
    'ios-aircraft-categories': [
        ('categories-offline', 'categories-baseline', False),
        ('categories-saved-offline', 'categories-baseline', None),
        ('categories-reconnect', 'categories-baseline', True),
        ('categories-synced', 'categories-synced', None),
        ('categories-refreshed', 'categories-synced', None),
    ],
    'ios-simulator-device': [
        ('offline', 'empty', False),
        ('device-saved-offline', 'empty', None),
        ('device-reconnect', 'empty', True),
        ('device-synced', 'device-original', None),
        ('device-edited', 'device-updated', None),
        ('device-refreshed', 'device-updated', None),
    ],
    'android-tailnumber-create': [
        ('offline', 'empty', False),
        ('tailnumber-saved-offline', 'empty', True),
        ('tailnumber-synced', 'tailnumber-created', None),
    ],
    'ios-flight-smoke': [
        ('signed-in', 'empty', None),
        ('ios-synced', 'original', None),
    ],
    'ios-offline-flight': [
        ('ios-synced', expected, online) if step == 'synced' else (step, expected, online)
        for step, expected, online in CREATE_STEPS
    ],
    'ios-sync-lost-response': [
        ('signed-in', 'empty', None),
        ('ios-replayed', 'original', None),
    ],
    'ios-keep-server-conflict': CONFLICT_STEPS + [('kept-server', 'server-conflict', None)],
    'ios-keep-device-conflict': CONFLICT_STEPS + [('kept-device', 'device-conflict-resolved', None)],
    'android-sync-lost-response': [
        ('signed-in', 'empty', None),
        ('replayed', 'original', None),
    ],
    'android-keep-server-conflict': CONFLICT_STEPS[:3] + [
        ('failed-dot', 'server-conflict', None),
        CONFLICT_STEPS[3],
        ('kept-server', 'server-conflict', None),
    ],
    'android-keep-device-conflict': CONFLICT_STEPS + [('kept-device', 'device-conflict-resolved', None)],
    'offline-flight': CREATE_STEPS,
    'flight-crud': CREATE_STEPS + [
        ('cancel-offline', 'original', False),
        ('cancelled', 'original', None),
        ('edited-offline', 'original', None),
        ('edit-reconnect', 'original', True),
        ('edit-synced', 'updated', None),
        ('delete-offline', 'updated', False),
        ('delete-cancelled', 'updated', None),
        ('deleted-offline', 'updated', None),
        ('delete-reconnect', 'updated', True),
        ('delete-synced', 'deleted', None),
        ('delete-refreshed', 'deleted', None),
    ],
    'flight-validation': [
        ('required-fields', 'empty', None),
        ('invalid-duration', 'empty', None),
        ('required-role', 'empty', None),
        ('solo-landings', 'empty', None),
        ('warning-saved', 'night-warning', None),
        ('night-only-saved', 'night-only', None),
    ],
}

import {session} from '../auth/session';
import {tokenPartition} from '../storage/flights';
import syncFlightData from './syncFlightData';
import {syncOfflineLessons} from '../lessons/offlineLessons';
import {syncOfflineSignatures} from '../training/offlineSigning';
import {notifyAutoSync} from './autoSync.mjs';
import {createSyncCoordinator} from './syncCoordinator.mjs';

const request = createSyncCoordinator({
  context: async () => {
    const version = session.snapshot().version;
    const partition = await tokenPartition();
    return {
      key: JSON.stringify([partition, version]),
      current: async () => session.snapshot().version === version && await tokenPartition() === partition,
    };
  },
  stages: {logbook: syncFlightData, lessons: syncOfflineLessons, signatures: syncOfflineSignatures},
  notify: notifyAutoSync,
});

export const requestLogbookSync = (options = {}) => request({...options, include: ['logbook']});
export const requestFullSync = () => request({include: ['logbook', 'lessons', 'signatures']});
export const requestFlightLessonSync = () => request({include: ['logbook', 'lessons']});
export const requestSignatureSync = () => request({include: ['signatures']});

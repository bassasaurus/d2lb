import React from 'react';
import PlatformActionButton from './PlatformActionButton';

/** @param {Omit<import('./controlTypes').AppButtonProps, 'title'|'state'|'tone'> & {changed: boolean, busy?: boolean}} props */
export default function SaveButton({changed, busy = false, disabled = false, ...props}) {
  return <PlatformActionButton {...props} title={busy ? 'Saving…' : changed ? 'Save' : 'Saved'}
    state={!busy && !changed ? 'saved' : 'idle'} disabled={busy || !changed || disabled} />;
}

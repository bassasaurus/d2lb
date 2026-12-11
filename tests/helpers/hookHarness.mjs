import React from 'react';

// State/ref slots for testing hook workflows without native services or a build.
export function hookHarness() {
  const slots=[];let cursor=0;
  return {
    react:{...React,useCallback:callback=>callback,useMemo:read=>read(),
      useRef:initial=>{const index=cursor++;return slots[index] ||= {current:initial};},
      useState:initial=>{const index=cursor++;if (!(index in slots))slots[index]=typeof initial==='function'?initial():initial;
        return [slots[index],next=>{slots[index]=typeof next==='function'?next(slots[index]):next;}];}},
    render(read) {cursor=0;return read();},
  };
}

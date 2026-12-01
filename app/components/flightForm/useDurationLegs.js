import { useState } from 'react';

export function useDurationLegs(durationSchema) {
  const [addedDuration, setAddedDuration] = useState('');
  const [legEntryVisible, setLegEntryVisible] = useState(false);
  const [legAdditions, setLegAdditions] = useState([]);
  const canAddLeg = duration => durationSchema.isValidSync(duration)
    && durationSchema.isValidSync(addedDuration)
    && Math.round(Number(duration) * 10) + Math.round(Number(addedDuration) * 10) <= 600;
  return {
    addedDuration, setAddedDuration, legEntryVisible, setLegEntryVisible, setLegAdditions,
    lastLegAddition: legAdditions[legAdditions.length - 1], canAddLeg,
    reset() { setLegAdditions([]); setAddedDuration(''); setLegEntryVisible(false); },
  };
}

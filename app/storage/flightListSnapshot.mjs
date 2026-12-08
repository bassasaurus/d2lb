function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function dateKey(value) {
  const [month,day,year] = String(value || '').split('/').map(Number);
  return (year || 0)*10000+(month || 0)*100+(day || 0);
}

// Stable, immutable display rows allow React to skip cards that did not change.
// Payload/generation/error comparisons also cover edits and blocked outbox rows.
export function flightListSnapshot(rows, previous) {
  const records = new Map();
  let changed = !previous || previous.records.size !== rows.length;
  const items = rows.map(row => {
    const signature = [row.payload,row.state,row.generation,row.sync_error,Boolean(row.needs_attention)];
    const old = previous?.records.get(row.local_id);
    const unchanged = old && signature.every((value,index) => value === old.signature[index]);
    const item = unchanged ? old.item : freeze({
      ...JSON.parse(row.payload), local_id:row.local_id, sync_state:row.state,
      sync_generation:row.generation, sync_error:row.sync_error, needs_attention:Boolean(row.needs_attention),
    });
    changed ||= old?.item !== item;
    records.set(row.local_id,{signature,item});
    return item;
  });
  if (!changed) return previous;
  items.sort((a,b) => {
    const dates = dateKey(b.date)-dateKey(a.date);
    if (dates) return dates;
    const aSaved = Number.isSafeInteger(a.id) && a.id > 0, bSaved = Number.isSafeInteger(b.id) && b.id > 0;
    if (aSaved !== bSaved) return aSaved ? 1 : -1;
    if (!aSaved) return 0;
    const aIndexed = Number.isSafeInteger(a.logbook_number) && a.logbook_number > 0;
    const bIndexed = Number.isSafeInteger(b.logbook_number) && b.logbook_number > 0;
    if (aIndexed !== bIndexed) return aIndexed ? -1 : 1;
    const indexes = aIndexed ? b.logbook_number - a.logbook_number : 0;
    return indexes || b.id - a.id;
  });
  return {records,items:Object.freeze(items)};
}

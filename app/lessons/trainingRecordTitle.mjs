/** The public flight sequence identifies a training record; internal lesson IDs do not. */
export function trainingRecordTitle(record = {}) {
  const number = record.flight_number;
  return number ? `Training Record — Flight ${number}` : 'Training Record';
}

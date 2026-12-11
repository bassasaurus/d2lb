import {useRef} from 'react';
import {lessonSaveValues} from '../../lessons/lessonWorkflow.mjs';
import {prepareFlightEntry} from '../../forms/simulatorEntry.mjs';
import {prepareLaunchEntry} from '../../forms/launchMethods.mjs';
import {normalizeRoute} from '../../airports/routeCheck.mjs';
import {formFeedback} from '../../forms/errorFeedback.mjs';

export function useFlightSubmission({save, draft, selectedAircraft, onSaved, onEnterLessonDetails, onReset}) {
  const working = useRef(false);
  const lessonIntent = useRef(false);
  async function submit(values, helpers) {
    if (working.current) return;
    working.current = true;
    const enterLesson = lessonIntent.current;
    try {
      draft.savedNavigation.current = false;
      const prepared = lessonSaveValues(values, enterLesson);
      const result = await save({...prepareLaunchEntry(prepareFlightEntry(prepared), selectedAircraft(prepared)),
        route: normalizeRoute(values.route), validate_airports: true});
      await draft.handle.current.complete();
      draft.savedNavigation.current = true;
      helpers.resetForm({values});
      onReset?.();
      if ((enterLesson || values.dual) && onEnterLessonDetails) onEnterLessonDetails(result);
      else onSaved?.(result);
    } catch (error) {
      const feedback = formFeedback(error, 'flight');
      helpers.setErrors(feedback.fields);helpers.setStatus(feedback.status);
    } finally {
      working.current = false;helpers.setSubmitting(false);
    }
  }
  return {submit, setLessonIntent: value => {lessonIntent.current = value;}};
}

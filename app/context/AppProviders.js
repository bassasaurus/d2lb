import React, {createContext, useContext, useEffect, useMemo, useRef, useState} from 'react';

const SessionContext = createContext(null);
const ActivityContext = createContext(null);
const FormGuardsContext = createContext(null);
const TrainingNotificationsContext = createContext(null);

function required(context, name) {
  if (context === null) throw new Error(`${name} must be used inside its provider.`);
  return context;
}

export function SessionProvider({isSignedIn, reason, version, signOut, children}) {
  const value = useMemo(() => ({isSignedIn, reason, version, signOut}), [isSignedIn, reason, version, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
export function useAuthSession() {return required(useContext(SessionContext), 'useAuthSession');}

export function ActivityProvider({sessionVersion, children}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {setVisible(false);}, [sessionVersion]);
  const value = useMemo(() => ({visible, setVisible}), [visible]);
  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>;
}
export function useActivity() {return required(useContext(ActivityContext), 'useActivity');}

export function FormGuardsProvider({children}) {
  const guards = useRef(new Map());
  return <FormGuardsContext.Provider value={guards}>{children}</FormGuardsContext.Provider>;
}
export function useFormGuards() {return required(useContext(FormGuardsContext), 'useFormGuards');}

export function TrainingNotificationsProvider({value, children}) {
  return <TrainingNotificationsContext.Provider value={value}>{children}</TrainingNotificationsContext.Provider>;
}
export function useTrainingNotifications() {return required(useContext(TrainingNotificationsContext), 'useTrainingNotifications');}

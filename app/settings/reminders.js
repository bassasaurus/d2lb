import { formatDate } from '../formatting/dates.mjs';
export const remindersUrl = '/api/mobile/reminders/manage/';

export const reminderKinds = [
  ['expiration', 'Custom'],
  ['flight_review', 'BFR'],
  ['instructor_renewal', 'FIRC'],
  ['ipc', 'IPC'],
  ['flight_time', 'Flight Time Milestone'],
  ['flight_condition', 'Flight Conditions'],
  ['category_class', 'Category / Class Time'],
  ['time_in_type', 'Time in Type'],
  ['crew_in_type', 'Crew Position in Type'],
  ['company_time', 'Time at Company'],
];

export const crewPositions = [
  ['pilot_in_command', 'PIC'],
  ['second_in_command', 'SIC'],
  ['solo', 'Solo'],
  ['dual', 'Dual Received'],
];

export const reminderDateLabel = formatDate;

export const flightReviewTypes = [
  ['flight_review', 'Flight Review'],
  ['proficiency_check', 'Qualifying Pilot Proficiency Check'],
  ['practical_test', 'Pilot Practical Test'],
  ['cfi_practical_test', 'Flight Instructor Practical Test'],
  ['wings', 'Completed WINGS Phase'],
];

export const flightConditions = [
  ['pilot_in_command', 'PIC'],
  ['second_in_command', 'SIC'],
  ['solo', 'Solo'],
  ['dual', 'Dual Received'],
  ['instructor', 'CFI'],
  ['simulator', 'Sim'],
  ['cross_country', 'Cross-Country (XC)'],
  ['night', 'Night'],
  ['instrument', 'Actual Instrument'],
  ['simulated_instrument', 'Simulated Instrument'],
];

export const reminderTypeDescriptions = {
  flight_review: 'Biennial Flight Review',
  instructor_renewal: 'Flight Instructor Refresher Course',
  ipc: 'Instrument Proficiency Check',
};

export const milestoneClassifications = [
  ['ASEL', 'Airplane — Single-Engine Land'], ['AMEL', 'Airplane — Multi-Engine Land'],
  ['ASES', 'Airplane — Single-Engine Sea'], ['AMES', 'Airplane — Multi-Engine Sea'],
  ['HELO', 'Rotorcraft — Helicopter'], ['GYRO', 'Rotorcraft — Gyroplane'],
  ['GL', 'Glider'], ['PL', 'Powered-Lift'], ['BALLOON', 'Lighter-Than-Air — Balloon'],
  ['AIRSHIP', 'Lighter-Than-Air — Airship'],
];

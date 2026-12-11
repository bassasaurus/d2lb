import React from 'react';
import AppButton from './AppButton';

/** @param {Omit<import('./controlTypes').AppButtonProps, 'tone'>} props */
export default function PrimaryActionButton(props) {
  return <AppButton {...props} tone="positive" />;
}

import React from 'react';
import AppButton from './AppButton';

/** @param {Omit<import('./controlTypes').AppButtonProps, 'tone'> & {destructive?: boolean}} props */
export default function PlatformActionButton({ destructive = false, ...props }) {
  return <AppButton {...props} tone={destructive ? 'danger' : 'default'} />;
}

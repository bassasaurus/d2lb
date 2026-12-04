// Match the website's .25rem cards at its 16px root font size.
export const CARD_RADIUS = 4;
export const CONTROL_SPACING = 4;
export const FORM_SPACING = { field: 6, label: 4, section: 10 };

// Body-text line height plus vertical input padding, preserving the normal layout.
export const textInputHeight = fontScale => Math.max(40, Math.ceil(22*Math.max(1,fontScale))+16);

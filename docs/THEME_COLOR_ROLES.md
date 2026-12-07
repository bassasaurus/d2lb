# Mobile theme color roles

Resolve appearance and accent in `app/theme/palettes.mjs`. Components consume tokens rather than computing theme colors individually.

- `accentText`: the shared accent foreground. `primary` and the legacy `styles.blue` are aliases.
- `accentAlpha`: background-tint strength from 0 to 1, shared by every theme-tinted background. It never fades text.
- `accentBackground`: the tint calculated once for the appearance and Alpha. `selected` and `drawerSelected` are aliases, used by fields, checkboxes, options, and drawer selections.
- `accentOnBackground`: readable foreground for that tint. Selected text, drawer selected text, and selected borders use this role.
- `text` and `muted`: neutral Light/Dark text, unchanged by accent selection. Preserve the Default theme’s neutral items in custom themes.
- `actionText`, `actionBlue`, `actionGreen`, and `actionDanger`: fixed action colors, independent of theme accents and Alpha.
- `syncIndicatorSynced`, `syncIndicatorPending`, and `syncIndicatorFailed`: status colors, independent of accents.

The picker previews draft tokens without applying them to the app. Presets save immediately; Use Custom Color appears only after an unsaved custom edit. Custom RGB and Alpha are stored together as a hex color.

Flight Detail’s middle card uses `AppearanceTextScope` to retain ordinary Light/Dark presentation. Signature ink also retains appearance-based colors.

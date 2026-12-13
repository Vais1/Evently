# Evently UI design system

## Library roles

### UI Arc — primary foundation

Official docs: https://uiarc.dev/docs/introduction

Use UI Arc as the default component foundation. Its React components are copied into the repository as source and use CSS Modules. Read the component page, source, API, keyboard behaviour, accessibility and motion notes before installation.

Use its shared foundation tokens as the starting point for color, radius, typography and motion. Do not treat every component in the catalogue as required.

### Panel UI Web — selective specialist components

Official docs: https://panelui.dev/docs/web

Use Panel UI Web for the read-only RangeMeter on event details and selectively for data-rich organizer views. Its Tailwind 4 utilities scan only the meter package. The shadcn roles inherit Arc tokens without a second reset. It is built on shadcn and requires Tailwind CSS 4 plus shadcn theme tokens. It is distinct from `panelui-native`.

Do not introduce Panel UI for ordinary buttons, forms, menus or dialogs that are already handled by UI Arc.

### Tabler Icons

Official icons: https://tabler.io/icons

Use Tabler consistently for interface icons. Prefer clear labels alongside icons where an action is not universally obvious. Do not mix icon families.

## Shared styling rules

- Establish one semantic token source for background, foreground, surface, border, muted text, primary action, success, warning, danger and focus.
- Map the same tokens into Arc's CSS Modules and the Tailwind/shadcn variables required by Panel UI.
- Keep global CSS limited to resets, typography, tokens and required library setup.
- Avoid competing global resets, duplicate radius scales or two different button systems.
- Inspect the actual copied source before modifying component internals.
- Do not invent component props, variants, slots or API names.

## Visual direction

- Clean, compact and direct.
- Prioritize event discovery, registration and rapid check-in.
- Keep the public event card focused on event title, date, venue, banner and availability.
- Organizer screens prioritize event status, attendance counts, attendee list and check-in.
- Avoid unnecessary decorative panels, empty charts, filler marketing copy and fake data.
- Use meaningful spacing and typography hierarchy rather than excessive borders or shadows.
- Make the public registration flow mobile-first.

## Interaction and accessibility

- Semantic HTML and accessible names.
- Visible keyboard focus.
- Keyboard-operable menus, dialogs, tables and scanner controls.
- Dialog focus management and Escape behaviour.
- WCAG AA text contrast.
- Never use color alone to convey status.
- Respect `prefers-reduced-motion`.
- Provide touch-friendly controls.
- Camera permission is explained before scanning; manual ticket-code entry remains available.
- Data-driven views implement loading, empty, error, success and permission-denied states.

## Installation caution

Panel UI Web currently documents Tailwind CSS 4 and shadcn theme-token requirements. UI Arc's copied source and CSS Modules are a separate styling approach. Test the combined setup in a small vertical slice before adding many components. Keep one token system and avoid overlapping component responsibilities.

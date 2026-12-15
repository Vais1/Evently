# Evently UI design system

## Library roles

### Panel UI Web: components and design

Official docs: https://panelui.dev/docs/web

Every control, field, panel, badge and notice comes from the `panelui-web` npm package. Panels are framed (`Frame`): a muted band with a title around a bordered card. It needs Tailwind CSS 4 and shadcn theme tokens. It is distinct from `panelui-native`. This replaced the earlier UI Arc component layer on 14 December 2026 at the project owner's request.

### UI Arc: motion and five components

Official docs: https://uiarc.dev/docs/introduction

Arc's components are copied into `apps/web/src/arc` (the shadcn registry way) for the jobs where Panel UI has no component or Arc is its documented pick: `FileDropzone`, `NumberField`, `SegmentedControl`, `ConfirmMorph`, `CopyButton` (see the component map). They depend on `motion`. Local changes are listed at the top of each file: icons come from `arc/icons.ts` (Tabler, filled where one exists), Arc's `--accent*` variables are `--arc-accent*` so they cannot collide with Panel UI's `--accent`, and `NumberField` uses proportional digits because DM Sans pads tabular ones. Arc's other tokens are mapped onto the same shadcn roles in `style.css` (the Arc bridge block), so light and dark stay defined in one place. Wrap each Arc component in `<div data-arc>`: that gives it Arc's keyboard focus outline without doubling Panel UI's own rings. Never use an Arc component and a Panel UI component for the same job.

Animate transform and opacity only, one entrance per page, presses at 0.97, hover colour changes in 0.16s, and always honour reduced motion. The easing and duration values live in `apps/web/src/style.css`.

### Tabler Icons

Official icons: https://tabler.io/icons

Use Tabler consistently for interface icons, in the solid `...Filled` variants (`@tabler/icons-react/icons/IconNameFilled`). Where Tabler has no filled variant for a glyph (refresh, print, scan), use a text label or the closest filled glyph. Prefer clear labels alongside icons where an action is not universally obvious. Do not mix icon families.

### No native controls

No browser-native date, time, select, file or confirm controls. Dates use `DatePicker`, times `TimePicker`, interrupting confirmations `AlertDialog`, an irreversible action confirmed in place `ConfirmMorph`, account actions `Menu`, section switching `Tabs`, filters `SegmentedControl`. Files use `FileDropzone`, whose input stays hidden. Capacity uses `NumberField`.

## Themes

Light and dark share one set of roles in `apps/web/src/style.css` (`:root` and `.dark`). A fixed script in the document head applies the saved or system choice before first paint, and the header button switches it and stores it in `localStorage`. Dark lifts the primary, success, warning and destructive colours so text keeps contrast. Print always uses the light roles.

Text roles keep at least 4.5:1 against the background in both themes, and the `--input` border (field, checkbox and chip outlines) keeps at least 3:1. Recheck both when changing a token. Layouts must fit 320px without horizontal scrolling.

## Time context

Event times are Malaysia time. `apps/web/src/when.tsx` reads the clock only after mount (so server and browser markup agree) and labels events Live now, Today, Tomorrow or In N days. Live status pulses by scale and opacity and stops under reduced motion.

## Shared styling rules

- Establish one semantic token source for background, foreground, surface, border, muted text, primary action, success, warning, danger and focus.
- Define tokens once as the shadcn variables Panel UI reads.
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

`style.css` must keep the `@source` line for `panelui-web/dist`, or its utility classes are not generated. Read a component's own documentation before using a prop.

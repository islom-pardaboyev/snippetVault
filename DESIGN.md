# Design

Kept is a warm, quiet workspace with one orange accent. The sources of truth are the handoff files
in `design/`: `Kept App.dc.html` (every screen, state and piece of copy) and
`Kept Design System.dc.html` (tokens, components and motion).

## Colour

Tokens live in `src/index.css` with light and dark variants, and are exposed to Tailwind through
`@theme inline`.

| Token | Tailwind | Role |
| --- | --- | --- |
| `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--field` | `bg`, `surface`, `surface-2`, `surface-3`, `field` | Page, card, inset and hover surfaces |
| `--line`, `--line-strong` | `line`, `line-strong` | Hairline and emphasised borders |
| `--text`, `--muted`, `--faint` | `ink`, `muted`, `faint` | Primary, secondary and placeholder text |
| `--accent`, `--accent-hover`, `--accent-ink`, `--accent-soft` | `accent*` | Primary actions, focus rings, selection, the logo |
| `--ok`, `--warn`, `--info`, `--danger` (+ `-soft`, `--danger-text`) | `ok`, `warn`, `info`, `danger*` | Status: toasts, banners, validation, destructive actions |
| `--code-bg`, `--t-*` | `code` | Code surfaces and syntax colours |

Languages are marked by a coloured dot (`langColor` in `src/lib/utils.ts`). Collections use the
four `SWATCHES` from `src/components/NewGroupDialog.tsx`.

Theme modes are System, Light and Dark (`sv:theme`). `data-theme` on `<html>` always holds the
resolved `light` or `dark`.

## Type

- UI: **Geist** (`--font-sans`). Page titles 28–30px / 700, tracking `-0.04em`. Dialog titles
  18px / 650.
- Code: **Geist Mono** (`--font-mono`), also used for keys, file names and counts.
- Body 14px. Caps labels use `.label-caps`.

## Components

`.btn` (38px) with `-primary`, `-ghost`, `-danger` (soft), `-danger-solid`, `-ok`, `-icon` and the
sizes `-sm` (30px), `-md` (34px), `-lg` (44px). `.field` for every input (42px, accent focus ring,
`.field-error` / `.field-ok`). `.chip`, `.tag-pill`, `.card`, `.panel`, `.dialog`, `.menu`, `.kbd`.

## Shape, depth and motion

Cards are 14px, panels 16px, dialogs 20px. One floating shadow (`shadow-float`) for menus, dialogs
and toasts. Motion uses `.anim-rise`, `.anim-fade`, `.anim-scale`, `.anim-sheet`, `.anim-shake`,
`.anim-pop` and the skeleton shimmer; all of it is disabled under `prefers-reduced-motion`.

## Layout

Desktop (900px and up, the `desk:` breakpoint): a 252px sidebar and a sticky header. Below 900px:
a bottom tab bar (Library, Favorites, **+ New**, Collections, More) with a More sheet. Check light,
dark and a 375px phone width before calling a screen done.

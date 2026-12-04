# Kept — handoff to Claude Code

Put this folder in the snippetVault repo as `design/`, then paste the prompt below into Claude Code.

## Files
- `Kept App.dc.html` — full interactive prototype (open in a browser, click through every screen)
- `Kept Design System.dc.html` — colors (light + dark), type, spacing, radii, components, alerts, motion
- `support.js` — runtime needed to open the two files above (keep next to them)

Demo codes in the prototype: admin passcode `2580`, Vault password `kept1234`.

## Prompt for Claude Code

```
Redesign the snippetVault app to match the new "Kept" design in /design.

Sources of truth:
- design/Kept App.dc.html — every screen, state, copy, and interaction (open it in a browser and click through)
- design/Kept Design System.dc.html — colors (light + dark), type, spacing, radii, components, toasts/alerts, motion

Tasks:
1. Rename the product to "Kept" (logo mark "{ }", fonts Geist + Geist Mono).
2. Move the design-system colors into CSS variables / Tailwind theme with light and dark modes; theme setting System / Light / Dark.
3. Restyle every existing page and component to match the design. Keep existing logic, data layer, Supabase calls and routes — change UI only unless the design adds a feature.
4. Auth: replace GitHub sign-in with Google OAuth; add the "confirm your email" banner.
5. Mobile (<900px): bottom tab bar (Library, Favorites, +New, Collections, More) + "More" bottom sheet instead of the sidebar.
6. Implement the states shown in the design: empty states, skeleton loaders, inline validation, toasts (success/error/info/undo), delete-confirm modals, share-link modal with expiry (1 day / 7 days / 30 days / never), Vault setup/unlock/recovery key, images + audio in Vault, app-lock keypad with cooldown, Trash (30 days), Shared links, Insights, Admin, command palette (Cmd+K), copy menu, version history, Run panel.
7. Animations: reuse the keyframes from the design (rise, scaleIn, fadeIn, shake, sheetUp, growX) and respect prefers-reduced-motion.

Work screen by screen; after each, compare with the design file and list anything you couldn't match.
```

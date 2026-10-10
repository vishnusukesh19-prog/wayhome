# Wayhome design system

Large, left-aligned humanist type, warm off-white surfaces, deep teal structure, and whitespace with hairline dividers. Figtree is the brand face. Scale: 13, 15, 17, 22, 32, 48. Spacing uses a 4px base. Controls use 14px corners, large surfaces 24px, and SOS is circular. Motion stays brief and functional. Light and dark palettes live in `apps/mobile/theme/tokens.ts`; urgent coral is reserved for SOS and urgent states, green for arrived/safe.

## Banned patterns

No emoji, decorative icon containers, repetitive icon cards, purple/blue/indigo gradients, glassmorphism, neon glows, blurred blobs, stacked shadow cards, safety clichés, generic hero copy, exclamation marks, cute cheerleading, Inter/Roboto brand type, decorative shimmer/bounce/confetti, unlabeled five-icon tabs, or cartoon placeholder avatars. Icons appear only when meaning is faster than words. SOS is custom drawn.

## M1 components

`Screen`, `Text`, `Button` (primary, secondary, text), `SOSControl`, `StatusBanner`, `ListRow`, `Divider`, and `Toggle` are in `apps/mobile/components/ui.tsx`. Copy is centralized in `apps/mobile/copy.ts`. Controls have a 56px minimum height; text supports system scaling.

# Prompt: redesign the UI/UX

Use this prompt for a visual and UX upgrade of the app, or for any later pass that has to stay consistent with the design system. It is filled in for LevelUp Engineer. Where it conflicts with an agreed project decision (listed below the prompt), the decision wins.

---

```text
You are a senior product designer and front-end engineer. Redesign the UI/UX of my web app, LevelUp Engineer, a knowledge base and interview-prep app for senior engineers moving towards Staff, Principal, Architect and Engineering Manager roles. Make it look professional yet colourful, bold, modern and easy to use. Keep all existing functionality working. This is a visual and UX upgrade, not a rewrite of the logic.

Tech stack: React 19 + Vite 8 + Tailwind CSS 4 + React Router 8, TypeScript, Vitest. Use only what's already in the project unless I approve a new dependency.

1. VISUAL STYLE
- Bold, confident and colourful, but still professional (think Duolingo's energy combined with Linear's polish).
- Use SOLID colours only: no gradients, no glassmorphism, no neon glows.
- Use plenty of whitespace, clear visual hierarchy, generous rounded corners (12–16px on cards, 10–12px on buttons) and soft subtle shadows.
- Use a light neutral background (e.g. #F7F7FB) with white cards. Also provide a dark mode built from the same tokens.

2. COLOUR SYSTEM (define as CSS variables / design tokens)
- Primary: a strong brand colour (e.g. indigo #4F46E5) for main actions and the active nav.
- Secondary accents, each with ONE consistent meaning across the app:
  - Blue #2563EB: information / learning content
  - Green #16A34A: success / completed / correct
  - Amber #F59E0B: in progress / warnings / streaks
  - Red #DC2626: errors / destructive actions
  - Purple #9333EA: achievements / premium / special
  - Teal #0D9488: stats / progress / insights
- Give each colour a tint (10–15% for backgrounds and badges), a base shade and a darker shade (for hover and pressed states).
- Colour-code sections, categories, tags and icons consistently, so users can learn the meaning of each colour. Never rely on colour alone: always pair it with an icon or a label.
- All text must meet WCAG AA contrast (4.5:1 for body text).

3. TYPOGRAPHY
- Use a modern sans-serif (e.g. Inter, Plus Jakarta Sans or Poppins for headings with Inter for body text).
- Use a clear type scale (e.g. 12/14/16/20/24/32/40px), bold headings, 1.5 line-height for body text, and a maximum line length of about 70 characters.

4. BUTTONS & INTERACTIVE ELEMENTS
- Variants: primary (solid), secondary (tinted background), outline, ghost, destructive, and icon buttons.
- Sizes: sm, md and lg. Minimum touch target of 44×44px.
- Every button needs default, hover, active/pressed, focus-visible and disabled states, plus a loading state with a spinner.
- Hover: slight lift (translateY(-2px)), a deeper shadow and the darker shade.
- Pressed: scale(0.97).
- Focus: a clear 3px focus ring in the button's colour (for keyboard users).
- Optional subtle ripple or shine effect on primary CTAs.
- Inputs, toggles, checkboxes, tabs and chips should match the same style, with animated focus states.

5. ANIMATIONS & TRANSITIONS
- Keep motion purposeful and quick: 150–250ms for UI feedback and 300–400ms for page or section transitions. Use ease-out or cubic-bezier(0.2, 0.8, 0.2, 1).
- Page or route transitions: fade plus a slight slide-up.
- Cards: staggered fade-in on load, and a lift on hover.
- Lists: items animate in when added or removed.
- Modals and drawers: scale or slide in with a backdrop fade.
- Feedback: a success checkmark animation, a gentle shake on error, confetti or a pop on achievements, number count-up on stats, and animated progress bars and rings.
- Skeleton loaders instead of blank screens or spinners for content.
- Toast notifications that slide in, colour-coded by type.
- Respect prefers-reduced-motion by disabling or simplifying animations.
- Animate only transform and opacity, for 60fps performance.

6. NAVIGATION & UX
- Make it obvious where the user is: highlight the active nav item and use breadcrumbs or page titles.
- Desktop: a sidebar or top nav with icons and labels.
- Mobile: a bottom tab bar (max 5 items) or a hamburger menu that opens a slide-in drawer.
- One clear primary action per screen.
- Use friendly empty states with an illustration and a call to action.
- Write clear, plain-English labels and microcopy, with helpful error messages that say how to fix the problem.
- Show progress for any multi-step flow.
- Add keyboard navigation and ARIA labels throughout.

7. GRAPHICS & ICONS
- Use one consistent icon set (e.g. Lucide or Heroicons), tinted with the colour-coding system.
- Embed lightweight inline SVG illustrations for the hero/dashboard header, empty states, onboarding, success screens and the 404 page. Use flat style with solid colours from the palette.
- Use decorative solid shapes or blobs sparingly in the backgrounds of key sections.
- Wherever data is shown, use charts or progress visuals in the palette colours.

8. RESPONSIVENESS
- Mobile-first, with breakpoints at 480, 768, 1024 and 1280px.
- Fluid grids (CSS Grid / Flexbox), and cards that reflow from 1 column to 2, 3 or 4 columns.
- No horizontal scrolling. Tables become stacked cards on mobile.
- Test at 360px, 768px, 1024px and 1440px widths.

9. CODE QUALITY
- Put all colours, spacing, radii, shadows and durations in a single design-token file.
- Build reusable components (Button, Card, Badge, Modal, Toast, Nav, EmptyState, Skeleton).
- No inline magic numbers, and keep it lightweight (no heavy animation libraries unless justified).

DELIVERABLES
1. A short summary of the design system (palette, type scale, spacing, motion rules).
2. The updated code, file by file.
3. A list of every screen you changed and what improved.
4. A quick accessibility and responsiveness checklist confirming each item above.

Start by reviewing the current UI and listing the top 10 UX problems you see. Then implement the redesign.
```

---

## Project decisions that override the prompt

- **Themes stay.** The app has 7 solid-colour themes (`src/styles/themes.css`), and `scripts/checks/themes-contrast.test.ts` checks each one for WCAG AA. The redesign adds the semantic palette to every theme. It does not replace them with a single light/dark pair.
- **Solid colours only.** This was already a rule (no gradients), and the prompt agrees.
- **Destructive actions** use `useConfirm()` from `src/components/ConfirmDialog.tsx`, never `window.confirm`.
- **Fonts:** Inter (body) and Plus Jakarta Sans (headings) are self-hosted with `@fontsource-variable`. Only the Latin files are precached for offline use.
- **Icons:** the app keeps its own Lucide-style inline set (`src/components/Icon.tsx`). No icon library was added.
- **Mobile navigation:** a bottom tab bar (Home, Topics, Interview, Flashcards, More) below 1024px. "More" opens the full menu drawer.
- **Colour meanings** live in `src/components/ui/hues.ts` and `src/styles/themes.css`. Reuse them; don't add ad-hoc Tailwind palette colours.
- **Where things are:** colours per theme in `src/styles/themes.css`; type, radii, shadows and motion in `src/styles/tokens.css`; components in `src/components/ui/`.

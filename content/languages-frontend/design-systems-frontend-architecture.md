---
id: design-systems-frontend-architecture
title: "Design Systems and Frontend Architecture"
group: languages-frontend
tags: [design-systems, design-tokens, component-libraries, storybook, monorepo, frontend-architecture]
level: Senior
estimatedMinutes: 70
related: [reactjs, accessibility, micro-frontends, typescript, web-performance, testing-strategy]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **A design system is a product, not a component folder.** It is the shared set of design decisions, reusable interface components, patterns and documentation that keeps many products looking and behaving consistently, plus the team and process that maintain them. Without an owner, and users it understands, it decays into another inconsistent library.
- **Design tokens are the foundation.** A token is a named design decision (a colour, spacing, type size, corner radius, animation timing) stored as data. They come in layers: raw values (primitive), roles such as "primary text colour" (semantic), and component-specific values. Themes, dark mode and rebrands change which value each role points to, not the components.
- **Component APIs are a contract with many teams.** Prefer composition over long lists of props, keep accessibility built in, and treat every prop, slot and class name as public API that needs versioning.
- **Ship it like a library.** Semantic versioning, changelogs, codemods for breaking changes, visual regression tests and automated upgrade pull requests. Adoption depends on upgrades being cheap.
- **Frontend architecture at scale is about boundaries.** Clear layers and module boundaries enforced by tooling, a small **shared kernel** (the code genuinely shared by everyone), and dependency rules, so dozens of engineers can work in one codebase (or many) without everything depending on everything.

## Core Concepts

### Why this matters

A company has six apps built by different teams. There are 140 slightly different greys, four kinds of date picker, buttons that behave differently on each screen, and accessibility bugs fixed in one place but not the others. A rebrand is estimated at six weeks per app. A design system turns those repeated decisions into one maintained source, so products look consistent, accessibility is fixed once, and a rebrand becomes a change to a few dozen values.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Design system | Shared design decisions, UI components, patterns and documentation, plus the team and process behind them. |
| Design token | A named design decision stored as data, such as `color.text.primary`, used by both design tools and code. |
| Component library | Reusable, coded interface building blocks: Button, TextField, Dialog. |
| Theme | A set of values for the tokens, such as light mode or dark mode, or a brand. |
| Storybook | A tool that shows each component in isolation, in all its variants, as living documentation. |
| Monorepo | One repository holding many packages or applications. |
| Codemod | A script that rewrites code automatically, used to make upgrades painless. |
| Visual regression test | An automated screenshot comparison that catches unintended visual changes. |
| CSS custom properties | CSS variables (`--color-text-primary`) that can be changed per theme at runtime. |
| SSR | Server-side rendering: producing a page's HTML on the server rather than in the browser. |

### What a design system contains

| Layer | What it is | Examples |
|---|---|---|
| **Principles** | The why: what the product should feel like, and how to decide | "Clarity over decoration", "accessible by default" |
| **Design tokens** | Named, platform-neutral design decisions | `color.text.primary`, `space.4`, `radius.control` |
| **Foundations** | Rules for colour, type, spacing, layout grids, iconography, motion | A type scale, a 4 px spacing grid |
| **Components** | Coded, accessible UI building blocks, matched by design-tool components | Button, TextField, Dialog, DataTable |
| **Patterns** | Combinations of components for common tasks | Forms with validation, empty states, filtering a list |
| **Documentation** | Usage guidance, do's and don'ts, live examples, API reference | A Storybook or documentation site |
| **Process** | How it's governed, contributed to, versioned and released | A contribution model, a release cadence |

### Design tokens in layers

```json
{
  "primitive": { "blue": { "600": "#1d4ed8" }, "grey": { "900": "#111827", "50": "#f9fafb" } },
  "semantic": {
    "color": {
      "action": { "primary": "{primitive.blue.600}" },
      "text": { "primary": "{primitive.grey.900}" },
      "surface": { "default": "{primitive.grey.50}" }
    }
  },
  "component": { "button": { "primary": { "background": "{semantic.color.action.primary}" } } }
}
```

- **Primitive tokens** are the raw palette and scales. Components never use them directly.
- **Semantic tokens** name a **role** (`color.text.primary`, `color.border.danger`). Themes and dark mode change which primitive each role points to.
- **Component tokens** (optional) allow a component to be tuned without affecting the role everywhere.

A **token pipeline** (for example the Style Dictionary tool) transforms one source of tokens, often synced from the design tool's variables (in Figma, for example), into CSS custom properties, TypeScript constants, and iOS and Android resources. The Design Tokens Community Group's JSON format is a common way to exchange them.

### Component API design

- **Composition over configuration:** `<Card><Card.Header>…</Card.Header><Card.Body>…</Card.Body></Card>` stays flexible. A `Card` with 25 props for every variation becomes impossible to change.
- **Variants as a small, closed set** (`variant="primary" | "secondary" | "danger"`), mapped to tokens, rather than free-form colour props.
- **Accessible by default:** correct ARIA roles (labels that tell assistive technology what each element is), keyboard behaviour and focus management built in (the Accessibility topic covers this in depth). **Headless** component libraries such as React Aria and Radix supply the behaviour without any styling.
- **Escape hatches, deliberately:** `className`, `asChild` and a **polymorphic** `as` prop (which lets a component render as a different HTML element) let teams adapt without **forking** (copying and modifying the component), but each is API surface you must keep working.
- **Consistent naming and types**, documented in TypeScript, so editors guide users.

### Versioning and distribution

- **Packages** published from a monorepo: `@acme/tokens`, `@acme/react`, `@acme/icons`, each with its own version.
- **Semantic versioning:** major for breaking changes (removed or renamed props, changed behaviour, visual changes that break layouts), minor for additions, patch for fixes. Tools such as Changesets record the change type in each pull request and generate changelogs.
- **Codemods** (automated code transformations) for breaking changes, so upgrading is a command rather than a manual hunt.
- **Automated upgrade pull requests** (Renovate or Dependabot) in product repositories, so staying current is the default.

### Visual regression testing and documentation

- **Storybook** (or a similar tool) documents each component with stories for every variant and state. The stories double as test fixtures.
- **Visual regression tests** take screenshots of each story and compare them with approved baselines, catching unintended visual changes. Services such as Chromatic or Percy, or Playwright's screenshot comparison, do this in CI.
- **Interaction and accessibility tests** run against the same stories.

### Frontend architecture at scale

For large applications or many applications in one monorepo:

- **Layers with one-way dependencies:** for example `app → features → entities (domain) → shared`. A feature can use shared UI and domain code, but shared code never imports a feature.
- **Micro-frontends** (splitting a web app into separately built and deployed parts owned by different teams) are the most extreme form of boundary, covered below.
- **Module boundaries** per feature or domain, each with a public entry point (`index.ts`). Other modules import only from that entry point.
- **A small shared kernel:** the design system, utilities, API clients and domain types that genuinely belong to everyone. Everything else stays inside its feature.
- **Rules enforced by tooling:** lint rules or dependency checks (Nx module boundary rules, ESLint boundary plugins, dependency-cruiser) fail the build when a boundary is crossed.
- **Ownership:** each module has an owning team (a CODEOWNERS file), which matches the code structure to the team structure.

Splitting into micro-frontends is a further step with its own costs (see the Micro-frontends topic). Many organisations get most of the benefit from a well-bounded modular monolith on the frontend.

### Worked example: a rebrand through semantic tokens

A retailer with 4 web apps and 2 mobile apps is rebranding: new primary colour, new neutral palette, slightly rounder corners, and a dark mode for the first time.

**Before tokens:** an audit found 2,300 hard-coded colour values across the web apps, including 140 different greys, and colours duplicated in iOS and Android code. The estimate for a manual rebrand was 6 weeks per app.

**With semantic tokens**, introduced first:
- 38 semantic colour tokens (text, surface, border, action, feedback), 12 spacing tokens and 4 radius tokens.
- A codemod replaced hard-coded colours with the nearest semantic token, flagging about 9% of uses for a person to decide.
- A pipeline turns the tokens into CSS custom properties per theme, and into iOS and Android resources.

```ts
// Generate CSS custom properties for each theme from semantic tokens.
type Theme = Record<string, string>; // semantic token name -> primitive value
const themes: Record<'light' | 'dark', Theme> = {
  light: { 'color-text-primary': '#111827', 'color-surface-default': '#f9fafb', 'color-action-primary': '#0f766e' },
  dark:  { 'color-text-primary': '#f9fafb', 'color-surface-default': '#111827', 'color-action-primary': '#2dd4bf' },
};

export function themeCss(): string {
  return Object.entries(themes)
    .map(([name, t]) => `[data-theme="${name}"] {\n` +
      Object.entries(t).map(([k, v]) => `  --${k}: ${v};`).join('\n') + '\n}')
    .join('\n\n');
}
// Components only ever use var(--color-action-primary), never a hex value.
```

**What the numbers show:**
- The rebrand itself became a change to about 40 token values and one release of `@acme/tokens`, plus visual review, instead of 6 weeks per app.
- Dark mode came almost free: a second mapping for the same 38 semantic tokens, plus fixes in about 20 places where components had assumed a light background.
- The work that mattered was the migration *to* tokens (about 3 weeks per app with the codemod), which also removed 130 of the 140 greys. The rebrand was the business case that paid for it.
- Visual regression tests flagged 260 changed stories, which designers reviewed in two days. Without them, regressions would have reached users.

## How It Works

How a change to the design system reaches products: it's built, tested visually and released as versioned packages, and products upgrade through automated pull requests, with codemods for breaking changes.

### From a design change to every product

```mermaid
sequenceDiagram
  participant Des as Designer
  participant DS as Design system repo
  participant CI as CI
  participant Reg as Package registry
  participant Bot as Upgrade bot
  participant App as Product repo
  %% step: A designer changes a variable in the design tool, for example the danger colour, and the change is exported as a pull request to the token source in the design system repository.
  %% step: CI builds the tokens for every platform and the component packages, then runs unit, interaction and accessibility tests against the stories.
  %% step: Visual regression tests screenshot every story and compare with the approved baselines. The designer and a maintainer review and approve the changed screenshots in the pull request.
  %% step: On merge, the change entry (patch, minor or major) drives the version bump and the changelog. The packages are published to the registry.
  %% step: The upgrade bot notices the new version and opens a pull request in each product repository, with the changelog and, for a major version, the codemod to run.
  %% step: The product's own CI runs its tests and visual checks against the new version.
  %% step: The product team merges. Adoption of the new version across products is tracked from the dependency data, so the design system team sees who is behind.
  Des->>DS: Token change as a pull request
  DS->>CI: Build tokens and packages, run tests
  CI-->>DS: Visual diffs for review and approval
  DS->>Reg: Merge, version and publish
  Reg->>Bot: New version available
  Bot->>App: Upgrade pull request with changelog
  App-->>App: Product CI passes and the team merges
```

### Layered frontend architecture with enforced boundaries

```mermaid
flowchart TD
  app["app: routing, shell, composition"] --> features["features: checkout, search, account"]
  features --> entities["entities: product, order, customer"]
  features --> shared["shared: design system, API client, utilities"]
  entities --> shared
  app --> shared
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Build your own design system | Several products, a distinct brand, a team to own it | One small product, or no capacity to maintain it | Full control vs a permanent product to run |
| Adopt an open-source system (Material, Fluent and similar) | Internal tools, speed matters more than brand | A strong brand that must look distinct | Fast and mature vs looking like everyone else and fighting its opinions |
| Headless primitives plus your own styling (React Aria, Radix) | You want custom visuals with solid accessibility and behaviour | You need a complete ready-styled kit | Accessibility handled vs more work on visuals |
| Copy-in components (the shadcn/ui approach) | Small teams wanting full ownership of code | Many products that must stay consistent and upgrade together | Easy to customise vs no central upgrades |
| One package per framework | Products share one framework | Several frameworks must be supported | Idiomatic APIs vs one codebase per framework |
| **Web components** (the browser's built-in standard for custom elements) | Several frameworks, long-lived systems | A single-framework estate with heavy server rendering needs | One implementation everywhere vs SSR and framework-integration friction |
| Runtime **CSS-in-JS** (styles written in JavaScript and generated in the browser) | Highly dynamic styling, existing investment | Server components, performance-sensitive pages | Developer comfort vs runtime cost and SSR complexity |
| Zero-runtime CSS (CSS modules, compile-time CSS-in-JS, utility classes) | New systems, server rendering | Teams that rely on runtime theming tricks | Fast and SSR-friendly vs less dynamic |

## Common Pitfalls & Anti-patterns

- **A component library with no owner** — built in a burst, then nobody fixes bugs or reviews contributions, and teams fork it.
- **Building for imagined needs** — dozens of components before any product uses them. Start from what products repeatedly build.
- **Primitive tokens used directly** — components that reference `blue.600` can't be themed. Use semantic roles.
- **Prop explosion** — one component with 30 boolean props instead of composition and variants.
- **Breaking changes in minor versions** — teams stop trusting upgrades and pin old versions forever.
- **No visual regression tests** — small style changes silently break layouts in products.
- **Mandating adoption without support** — a policy that every team must use it, with no migration help, creates resentment and workarounds.
- **Design and code out of sync** — the design tool's components differ from the coded ones, so designers design things engineers can't build with the system.
- **Everything in "shared"** — a shared folder that every feature depends on and that depends on features, so nothing can change safely.
- **Boundaries in documentation only** — without lint or build rules, import rules erode within months.

## Real-world Scenario

**Context:** a travel company had 5 product teams on one React monorepo and a mobile app. Its design system was a folder of 60 components with no owner. Teams copied and changed components rather than wait for fixes, which produced 4 different date pickers and 3 modal implementations, two of which trapped keyboard users.

**Constraints:** no budget for a big team. A brand refresh was planned within 9 months. Accessibility complaints had reached legal.

**Decision:**
- **A small team** (2 engineers, 1 designer, part of a product manager) to own the system as a product, with a roadmap driven by an audit of what teams actually built.
- **Semantic tokens first**, synced from the design tool, generating CSS variables and mobile resources.
- **Rebuilt the 12 most used components** on headless, accessible primitives, with Storybook stories, visual regression tests and accessibility checks in CI.
- **Versioned packages** with Changesets and automated upgrade pull requests. Codemods for each breaking change.
- **A contribution model:** teams could contribute components through a proposal and review, with the system team pairing on the first few.
- **Module boundaries** in the monorepo enforced with lint rules. Product features could no longer import each other's internals.

**Outcome:** within 6 months, 85% of UI on the main flows used system components, the duplicate date pickers and modals were gone, and the accessibility complaints stopped. The brand refresh shipped as a token release and a week of visual review.

**What they'd do differently:** measure adoption from the start (component usage in code, version lag per repository) and make the first codemods before announcing deprecations, not after teams complained.

## Interview Questions

### What is a design system, and how is it different from a component library? {#what-is-a-design-system}

**Level:** Foundation

**Model answer:**
A **component library** is code: reusable UI components such as buttons, inputs and dialogs.

A **design system** is broader. It's the shared language and toolkit for building consistent products:
- **Principles** that guide decisions.
- **Design tokens**: named decisions for colour, spacing, type, radius and motion.
- **Components** in code **and** in the design tool, kept in sync.
- **Patterns**: how components combine for common tasks (forms, empty states, navigation).
- **Documentation**: when and how to use each part, with examples.
- **People and process**: an owning team, a contribution model, versioning and releases.

**Why it matters:** consistency for users, speed for teams (no rebuilding the same things), accessibility built in once, and the ability to change the look of every product (a rebrand, dark mode) from one place.

**Signs it's a real design system:** designers and engineers both use it, it has an owner and a roadmap, it's versioned, and products can upgrade without fear.

**What the interviewer is looking for:**
The layers beyond components (tokens, patterns, documentation, process), the design-to-code link, and the benefits for users and teams.

**Follow-ups:**
- When is a component library enough?
- Who should own the design system?

**Red flags:**
- "It's our shared components folder."
- No mention of design or documentation.

### What are design tokens, and why use semantic tokens? {#design-tokens}

**Level:** Foundation

**Model answer:**
**Design tokens** are named design decisions stored as data: `color.text.primary = #111827`, `space.4 = 16px`, `radius.control = 6px`. They're the single source for visual values across platforms.

**Layers:**
- **Primitive tokens:** the raw palette and scales (`blue.600`, `space.4`).
- **Semantic tokens:** roles that say what a value is for (`color.action.primary`, `color.text.muted`, `color.border.danger`), pointing to primitives.
- **Component tokens** (optional): `button.primary.background`, pointing to semantic tokens.

**Why semantic tokens:**
- **Theming:** dark mode or a second brand is a different mapping of roles to primitives. Components don't change.
- **Intent is clear:** `color.text.muted` tells the next engineer when to use it. `grey.500` doesn't.
- **Safe change:** changing what "primary action" looks like changes every button consistently.

**Across platforms:** a pipeline (such as Style Dictionary) turns one token source into CSS custom properties, TypeScript constants, and iOS and Android resources, so web and mobile stay in step.

**What the interviewer is looking for:**
Tokens as data, the primitive and semantic layers, theming as remapping, and multi-platform generation.

**Follow-ups:**
- How many semantic colour tokens is too many?
- How would you sync tokens from a design tool to code?

**Red flags:**
- Components referencing hex values or primitive tokens directly.
- Tokens only in a Sass file for one web app.

### What makes a good component API? {#component-api-design}

**Level:** Foundation

**Model answer:**
A component's props, slots, events and class names are a **public contract** used by many teams, so design them as carefully as any API:

- **Small and predictable:** a few well-named props with sensible defaults.
- **Variants as closed sets:** `variant="primary" | "secondary" | "danger"` and `size="sm" | "md" | "lg"`, mapped to tokens, instead of free colour or pixel props.
- **Composition over configuration:** sub-components or slots (`Dialog.Title`, `Dialog.Body`, `Dialog.Actions`) instead of a prop for every possible piece of content.
- **Native behaviour preserved:** pass through standard HTML attributes, **forward refs** (let callers reach the underlying DOM element), and support both **controlled** use (the parent holds the input's value) and **uncontrolled** use (the input holds its own).
- **Accessible by default:** labels required where needed, correct roles, keyboard support and focus handling built in. It should be hard to use it inaccessibly.
- **Consistent naming** across components (`onOpenChange`, `isDisabled` or `disabled`, but the same everywhere).
- **Typed and documented**, so editors show the options.
- **Deliberate escape hatches** (`className`, `asChild`) with a clear statement of what's supported.

**Test the API:** write the three most common uses before building it. If they're awkward, the API is wrong.

**What the interviewer is looking for:**
Treating props as a public contract, closed variants, composition, native behaviour, accessibility by default, consistency and typing.

**Follow-ups:**
- When would you choose a compound component over props?
- How do you add a feature without breaking existing users?

**Red flags:**
- A `Button` with a `color` prop that accepts any CSS value.
- A dozen boolean props that interact in undocumented ways.

### How should a design system be documented? {#component-documentation}

**Level:** Foundation

**Model answer:**
Good documentation answers **when**, **how** and **why**, not just which props exist:

- **For each component:** purpose, when to use it and when not to (pointing to the right alternative), live examples of every variant and state, the props API generated from types, accessibility notes (keyboard behaviour, what labels are needed), content guidance, and do's and don'ts.
- **Foundations:** colour, type, spacing, layout, with the tokens and their intended uses.
- **Patterns:** forms, validation, empty states, loading, errors, with complete examples.
- **Getting started and upgrading:** installation, theming, the changelog, migration guides and codemods for each major version.
- **Contribution guide:** how to propose and build new components.

**Tooling:** Storybook (or a similar tool) is the usual base. Its stories show every state, generate prop tables, and double as fixtures for visual regression, interaction and accessibility tests. Many teams add a documentation site for guidance and patterns.

**Keep it alive:** documentation lives next to the code, is reviewed in the same pull requests, and is checked by tests where possible (stories that fail to render break the build).

**What the interviewer is looking for:**
Guidance beyond API tables, accessibility and content notes, patterns, upgrade documentation, stories as tests, and docs maintained with the code.

**Follow-ups:**
- How do you know whether people read the docs?
- How do you document a pattern that spans several components?

**Red flags:**
- Only an auto-generated props table.
- Documentation in a separate wiki that's months out of date.

### Should you build your own design system or adopt an existing one? {#build-vs-adopt-design-system}

**Level:** Foundation

**Model answer:**
**Adopt an existing system** (Material, Fluent, Carbon, or a component kit) when:
- The product is internal, or brand distinction matters little.
- The team is small and speed matters most.
- The system's look and behaviour fit your needs without heavy overriding.

**Build on headless primitives** (React Aria, Radix and similar) when you need your own visual identity but don't want to re-implement complex behaviour and accessibility (menus, comboboxes, dialogs, date pickers).

**Build your own** fully when:
- You have several products and platforms that must look and behave consistently.
- The brand is a differentiator.
- You can fund a team to own it for years.

**Questions to ask:** how many products and platforms? How distinct must the brand be? Who will maintain it in two years? How much will you fight an existing system's opinions?

**A common path:** start by adopting or building on primitives, with your own tokens from day one, and grow into a full system as the number of products grows. Tokens are the part to own early, because they make later changes cheap.

**What the interviewer is looking for:**
Clear criteria for adopt, build on primitives, or build, the maintenance cost of building, and owning tokens early.

**Follow-ups:**
- What does overriding an adopted system usually cost?
- How would you move from an adopted system to your own later?

**Red flags:**
- Building a full custom system for one small product.
- Adopting a system and then overriding most of its styles.

### How do you support theming, dark mode and several brands? {#theming-and-multi-brand}

**Level:** Senior

**Model answer:**
**Make components depend only on semantic tokens.** Then a theme is just a different mapping from semantic roles to values:

- **Implementation on the web:** semantic tokens become **CSS custom properties**, with one set per theme selected by an attribute or class (`[data-theme="dark"]`, `[data-brand="b2"]`). Switching themes changes variables, with no re-render and no new CSS for components.
- **Layers:** brand (primary colours, typography, radius) and mode (light, dark, high contrast) can be separate dimensions, combined at build time or through nested selectors.
- **Respect the user:** follow `prefers-color-scheme` by default, allow an explicit choice, and avoid a flash of the wrong theme by setting the attribute before first paint (from a cookie or an inline script on server-rendered pages).

**Dark mode is not inverted colours:**
- Surfaces get **lighter as they're raised**, rather than relying on shadows.
- Saturated brand colours often need adjusting for contrast on dark backgrounds.
- Every text and background pair must meet contrast requirements in **every** theme. Test contrast automatically from the token pairs.
- Images, illustrations and charts may need theme-aware variants.

**Multiple brands:** keep the **structure** shared (spacing, layout, components, behaviour) and let brands vary colour, type, radius and imagery. If brands start needing different components, question whether one system is the right model.

**Testing:** visual regression stories for each theme and brand combination that matters, plus automated contrast checks.

**What the interviewer is looking for:**
Semantic tokens as the mechanism, CSS custom properties per theme, separate brand and mode dimensions, real dark-mode design concerns, contrast checks, and no flash of the wrong theme.

**Follow-ups:**
- How would you add a high-contrast theme?
- What breaks when a component uses a primitive token?

**Red flags:**
- Dark mode by filtering or inverting colours.
- Theme switching that re-renders the whole app with new style objects.

### When should a component use composition rather than configuration? {#composition-vs-configuration}

**Level:** Senior

**Model answer:**
**Configuration** means one component with props for every variation: `<Modal title="…" footerButtons={[…]} showClose icon="warning" />`. **Composition** means smaller parts the user assembles: `<Dialog><Dialog.Title/><Dialog.Body/><Dialog.Actions/></Dialog>`.

**Configuration works for** small, stable, constrained components with few variations: a `Badge`, an `Avatar`, a `Spinner`. It enforces consistency strongly.

**Composition works for** components whose content varies: dialogs, cards, menus, tables, form fields, page layouts. Its advantages:
- New uses don't need new props, so the API stays small.
- Teams can insert their own content without forking.
- Each part has a clear job, so it's easier to test and document.

**Patterns for composition:**
- **Compound components** sharing state through context (`Tabs`, `Tabs.List`, `Tabs.Panel`).
- **Slots**: named places for content.
- **Headless components or hooks** that provide behaviour and accessibility, with the user supplying markup and styles.
- **`asChild` or polymorphism** to merge behaviour onto the user's own element.

**Balance:** composition gives freedom, which can reduce consistency. Ship opinionated **recipes** (a standard confirmation dialog built from the parts) for the common cases, so most users don't assemble from scratch.

**What the interviewer is looking for:**
Clear criteria for each, the composition patterns, and recipes to keep consistency.

**Follow-ups:**
- How does composition affect accessibility guarantees?
- How would you migrate a heavily configured component to a composed one?

**Red flags:**
- Adding another prop for each new request.
- Pure composition with no recipes, so every team builds dialogs differently.

### How do you version and distribute a design system? {#ds-versioning}

**Level:** Senior

**Model answer:**
**Packages:** publish from a monorepo as separate packages (`@acme/tokens`, `@acme/icons`, `@acme/react`, perhaps `@acme/css`), so products take only what they need and parts can release independently.

**Semantic versioning, strictly:**
- **Major:** removed or renamed components or props, changed behaviour, changed DOM structure that products may style or test against, token renames, visual changes large enough to break layouts.
- **Minor:** new components, props, variants or tokens.
- **Patch:** bug fixes that don't change the API.

**Tooling:** a change file per pull request (for example with Changesets) records the bump type and a human-readable note. Releases collect them into version bumps and changelogs.

**Make upgrades cheap and routine:**
- **Automated upgrade pull requests** in every product repository.
- **Codemods** for breaking changes, tested against real product code.
- **Deprecate before removing:** warnings in development, documentation and a removal date, usually one major version later.
- **Few majors:** batch breaking changes, perhaps one or two majors a year, with migration guides.
- **Support policy:** for example, the current and previous major get fixes.

**Distribution details:** ship **ES modules** (the standard JavaScript module format) that support **tree-shaking** (bundlers dropping unused components), TypeScript type declarations, CSS or tokens in a form products can consume, and **peer dependencies** for the framework (declaring "use the app's copy of React"), so products don't end up with two copies of React.

**What the interviewer is looking for:**
Separate packages, strict semver with clear major criteria, change files and changelogs, automated upgrades and codemods, deprecation periods, and a support policy.

**Follow-ups:**
- Is a visual change breaking?
- How would you handle a product stuck two majors behind?

**Red flags:**
- Breaking changes released as minor versions.
- One giant package that every product must upgrade at once.

### How do you ship a breaking change across 20 product teams? {#ds-breaking-changes}

**Level:** Senior

**Model answer:**
**First, avoid it if you can:** add a new prop or component alongside the old one, deprecate the old one, and remove it later. Most breaking changes can become additive changes plus a deprecation.

**When it's necessary:**
1. **Measure impact:** search all product repositories (code search or dependency analysis) for uses of the affected API. Knowing it's 340 uses in 14 repositories shapes the plan.
2. **Write a codemod** (for example with jscodeshift or ts-morph) that rewrites the old usage to the new one. Test it on the real repositories and measure how many uses it handles automatically.
3. **Deprecate first:** in a minor release, add the new API, mark the old one deprecated with development warnings and documentation, and give a removal date.
4. **Help directly:** open pull requests in product repositories running the codemod, or pair with teams that have unusual uses.
5. **Release the major** with a migration guide, after most usage has moved.
6. **Track adoption** of the new version and help the stragglers.

**Batch breaking changes** into planned majors rather than releasing one each month. Every major costs every team some time.

**Communicate:** a changelog entry, a migration guide, an announcement in the channels teams read, and office hours for questions.

**What the interviewer is looking for:**
Preferring additive changes, measuring impact across repositories, codemods, deprecation periods, proactive help, batched majors and adoption tracking.

**Follow-ups:**
- The codemod only handles 70% of cases. What then?
- A team refuses to upgrade. How do you handle it?

**Red flags:**
- Releasing a major and expecting teams to fix their code.
- No idea where the component is used.

### How do you set up visual regression testing for a component library? {#visual-regression-testing}

**Level:** Senior

**Model answer:**
**What it does:** renders components in a controlled environment, takes screenshots, and compares them with approved **baselines**. Differences above a threshold are flagged for a person to accept or reject.

**Setup:**
- **Stories as the test cases:** every component variant, state (hover, focus, disabled, error, loading), size, theme and brand that matters. Edge cases too: long text, right-to-left languages, empty content.
- **A tool** that renders stories and compares screenshots: a hosted service (such as Chromatic or Percy) or Playwright's screenshot assertions in your own CI.
- **Stable rendering:** fixed fonts, disabled animations, fixed dates and random data, consistent browser versions and viewport sizes. Most flaky visual tests come from these.
- **Review in the pull request:** changed screenshots shown side by side. A designer or maintainer approves intended changes, which become the new baselines.

**What it catches:** unintended changes from CSS refactors, token changes, dependency updates and browser differences, which unit tests miss.

**Pair with:** interaction tests (clicks, keyboard) and automated accessibility checks on the same stories, plus visual tests in product repositories for key pages.

**Cost control:** test the important combinations, not every permutation, and only re-snapshot stories affected by a change where the tool supports it.

**What the interviewer is looking for:**
Stories as fixtures, the baseline and review flow, sources of flakiness and how to remove them, and combining with interaction and accessibility tests.

**Follow-ups:**
- How do you avoid hundreds of false positives after a font update?
- Should product teams run visual tests too?

**Red flags:**
- Screenshots that differ between runs because of animations or live data.
- Approving every visual diff without looking.

### How should contributions to a design system work? {#ds-contribution-model}

**Level:** Senior

**Model answer:**
A design system team can't build everything every product needs. Without a contribution model, teams build their own versions and the system fragments. With a badly run one, the system fills with inconsistent components.

**Common models:**
| Model | How it works | Suits |
|---|---|---|
| **Centralised** | Only the system team builds components | Early stages, small organisations |
| **Federated** | Product teams contribute, the system team reviews and maintains | Most medium and large organisations |
| **Fully distributed** | Teams own parts of the system jointly | Mature organisations with strong shared standards |

**A workable federated process:**
1. **Check first:** does something already exist, or can an existing component be extended?
2. **Propose:** a short proposal with the use case, evidence that more than one product needs it, and a design.
3. **Decide the home:** in the core system, in a "labs" or community package with lighter guarantees, or local to the product.
4. **Build with support:** pairing with the system team, using the system's templates, tests, stories and accessibility checks.
5. **Review:** design, accessibility, API and code review against written criteria.
6. **Ownership after merge:** usually the system team maintains it, so contributors aren't left with long-term support.

**Make it worth contributing:** clear criteria, fast reviews (days, not months), credit for contributors, and good templates.

**Governance:** a small group (design, engineering, accessibility) that makes decisions in the open, with a public roadmap and decision log.

**What the interviewer is looking for:**
The models and when each fits, a lightweight process with criteria and a labs tier, support for contributors, clear ownership after merge, and open governance.

**Follow-ups:**
- A team needs a component this week and the system can't deliver. What do you advise?
- How do you prevent the labs package from becoming a junk drawer?

**Red flags:**
- A central team that's the only route for any change, with a months-long queue.
- Accepting every contribution with no criteria.

### How do you enforce module boundaries in a large frontend codebase? {#frontend-module-boundaries}

**Level:** Senior

**Model answer:**
**Define the structure:**
- **Layers** with one-way dependencies: `app` (routing, composition), `features` (user-facing capabilities), `entities` (domain models and their UI), `shared` (design system, API client, utilities). Lower layers never import higher ones.
- **Modules** within layers, by domain or feature (`features/checkout`, `features/search`), each with a **public entry point** (`index.ts`) that exports only what others may use.
- **Rules between modules** at the same level: features don't import each other. They communicate through the app layer, shared events, or by promoting shared code down a layer.

**Enforce with tooling, in CI:**
- **Import rules:** Nx module boundary tags, ESLint boundary plugins or dependency-cruiser fail the build on forbidden imports (a feature importing another feature, shared importing a feature, deep imports past an entry point).
- **TypeScript project references** or separate packages for hard boundaries.
- **Ownership:** CODEOWNERS per module, so changes get the owning team's review.
- **Dependency graphs:** visualise and watch the graph for cycles and growing coupling.

**Keep "shared" small:** code goes into shared only when two or more modules need it and it has no feature-specific knowledge. A shared folder that grows without limit becomes the place where everything is coupled.

**Why it pays:** teams can change their module without breaking others, builds and tests can run only for affected modules, and the code structure matches team ownership, which is often a precondition for splitting later (see Micro-frontends) if that's ever needed.

**What the interviewer is looking for:**
Layers and modules with public entry points, rules enforced by tooling in CI, ownership, a small shared kernel, and the benefits for teams and builds.

**Follow-ups:**
- Two features need the same piece of logic. Where does it go?
- How would you introduce boundaries into an existing tangled codebase?

**Red flags:**
- Boundaries only written in a wiki.
- A `utils` or `common` folder that depends on half the app.

### How do you measure design system adoption? {#measuring-ds-adoption}

**Level:** Senior

**Model answer:**
Adoption is the design system's main outcome. Measure it from code, not surveys alone.

**Coverage in code:**
- **Component usage:** scan product repositories (analysing imports and **JSX**, React's HTML-like syntax, with tools such as react-scanner, or custom scripts) for how often system components are used compared with local equivalents and raw HTML elements for the same purpose.
- **Token usage:** hard-coded colours, spacing and font sizes in CSS versus token references. Lint rules can count and prevent them.
- **Detached or forked components:** local copies of system components.

**Currency:**
- **Version lag:** which version each product uses, and how many majors behind it is. Upgrade pull requests merged within a target time.

**Design side:**
- Use of library components in the design tool, and detached instances.

**Outcomes:**
- Time to build common screens, UI bugs and accessibility issues in products, visual consistency audits, and satisfaction of designers and engineers using the system (a short survey each quarter).

**Use it well:**
- Track by team and over time, and look at **why** a team isn't adopting: missing components, bugs, slow releases or poor docs are the design system team's problems to fix.
- Don't use adoption figures to shame teams. That leads to gaming and resentment.

**What the interviewer is looking for:**
Code-based measures (components, tokens, forks), version lag, design-tool usage, outcome measures and satisfaction, and using data to find problems rather than blame teams.

**Follow-ups:**
- Adoption is 90% in new code but 20% in old code. What do you do?
- What target would you set for the first year?

**Red flags:**
- Measuring only package downloads.
- Adoption targets imposed on teams with no help.

### How should a design system team be structured and funded? {#ds-team-model}

**Level:** Architect

**Model answer:**
**Run it as a product.** Its users are designers and engineers in product teams, and its value is their speed, quality and consistency.

**Team shape** (for an organisation of about 10–30 product teams):
- **Engineers** (2–5) with deep frontend, accessibility and API design skills.
- **Designers** (1–3) owning foundations, components in the design tool and guidance.
- **Product manager** (often part-time) to prioritise from user research and adoption data.
- **Accessibility specialist** or strong accessibility skills in the team.
- **Content or documentation** support, sometimes shared.

**Where it sits:** often in a platform or developer-experience group, close to design leadership. It needs authority over standards, but must earn adoption.

**Funding:** as a permanent team, not a project. A system built in a project then abandoned decays in a year. The business case: hours saved by not rebuilding common UI, fewer UI and accessibility defects, faster brand and theming changes, and consistency across products.

**Working model:**
- A **roadmap** from audits, research and contribution requests.
- **Embedded time:** rotate team members into product teams for a few weeks, or run office hours, to understand real needs and help migrations.
- **Federated contribution** to scale beyond the core team.
- **Service levels:** response times for bugs and contributions, release cadence, support policy for older versions.

**Metrics:** adoption (components, tokens, version currency), satisfaction of designers and engineers, time saved on common work, accessibility issues in products.

**What the interviewer is looking for:**
A product mindset, a cross-disciplinary team, permanent funding with a business case, a working model that stays close to product teams, and clear metrics.

**Follow-ups:**
- With one engineer, what would you focus on?
- How do you prove the team's value at budget time?

**Red flags:**
- A side project for whoever has spare time.
- A team that builds components without talking to product teams.

### How do you build one design system for products in React, Angular and Vue? {#cross-framework-design-system}

**Level:** Architect

**Model answer:**
**Share what's framework-neutral, and decide how to share components.**

**Always shared:**
- **Tokens**, generated for every platform from one source.
- **CSS** for foundations and component styling (as plain CSS or CSS custom properties), so the look is consistent whatever renders it.
- **Design-tool components, guidance and documentation.**
- **Accessibility specifications** for each component: roles, keyboard interactions and focus behaviour.

**Options for components:**

| Approach | How | Pros | Cons |
|---|---|---|---|
| **Web components** (for example with Lit or Stencil) | One implementation, used from every framework | One codebase, long-lived | Server-side rendering and hydration are harder, framework integration (forms, events, typing) needs wrappers, styling through shadow DOM needs care |
| **One package per framework** | Native components in each framework, sharing tokens and CSS | Idiomatic APIs, best framework integration | Several implementations to keep in sync, more people needed |
| **Headless core plus thin framework bindings** | Framework-neutral state machines or logic, with small wrappers per framework | Behaviour shared, idiomatic APIs | More architecture, fewer ready-made tools |
| **CSS-only components** | Classes and markup conventions, no JavaScript components | Works everywhere | Behaviour and accessibility re-implemented per framework |

**Choosing:** count how much UI each framework renders and where the estate is heading. If most products are converging on one framework, invest there and give others CSS and tokens. If the mix is long term, web components or a headless core avoid triple maintenance, with framework wrappers to smooth integration.

**Keep them in sync:** shared visual regression stories per framework from the same specifications, and the same accessibility tests.

**What the interviewer is looking for:**
Tokens, CSS and specifications as the shared base, honest pros and cons of each component approach, choosing by estate direction, and keeping implementations consistent.

**Follow-ups:**
- What problems do web components cause with server-side rendering?
- How would you handle forms that must integrate with each framework's form library?

**Red flags:**
- Three separate design systems with no shared tokens.
- Assuming web components drop into every framework with no friction.

### Design a token pipeline from the design tool to web and mobile code. {#token-pipeline}

**Level:** Architect

**Model answer:**
**Source of truth:** decide whether tokens are authored in the design tool (variables) or in code (JSON in the repository). A common setup: designers edit variables, a sync plugin or API export opens a **pull request** with the token JSON, and the repository is the source of truth for releases. Changes are reviewed like code.

**Format and structure:**
- JSON in the Design Tokens Community Group format, or one your tooling supports, with **primitive**, **semantic** and optional **component** layers and references between them.
- **Modes and themes:** light, dark and brands as sets of values for the same semantic tokens.
- Metadata: descriptions, deprecation flags, and the platforms each token applies to.

**Build** (for example with Style Dictionary) into:
- **Web:** CSS custom properties per theme, plus TypeScript constants and types (so `token('color.text.primay')` fails at compile time).
- **iOS:** Swift constants or asset catalogue colours, including dark-mode variants.
- **Android:** XML resources or Compose theme values.
- **Documentation:** a generated token reference page.

**Quality checks in CI:**
- Every reference resolves, and there are no cycles.
- **Contrast checks** for declared text and background pairs in every theme.
- No unused or duplicate primitives, and naming rules followed.
- Visual regression tests for components when tokens change.

**Release:** a versioned tokens package, with renames treated as breaking changes (or kept as deprecated aliases for a period) and codemods for code using the old names.

**What the interviewer is looking for:**
A clear source of truth with review, layered references and modes, multi-platform outputs with types, automated contrast and integrity checks, and versioning with deprecated aliases.

**Follow-ups:**
- Designers want to change tokens without engineers. How do you allow that safely?
- How do you handle a token that only exists on one platform?

**Red flags:**
- Tokens copied by hand into each platform.
- Design-tool changes reaching production with no review.

### How would you structure the frontend architecture for 15 teams working on one product? {#frontend-architecture-at-scale}

**Level:** Architect

**Model answer:**
**Start with a modular monolith** in a monorepo before considering micro-frontends: one deployable application (or a few) with strong internal boundaries.

**Structure:**
- **Domains mapped to teams:** each team owns one or more feature modules (`features/checkout`, `features/search`), with CODEOWNERS.
- **Layers** with one-way dependencies (app → features → entities → shared), enforced by lint and build rules.
- **A small shared kernel:** the design system, API clients generated from contracts, authentication, analytics, feature flags, and shared domain types. Owned by a platform or frontend infrastructure team, changed through review.
- **Public entry points per module**, no deep imports, no imports between features.

**Delivery:**
- **Affected-only builds and tests** using the monorepo tool's dependency graph (Nx, Turborepo), so CI time grows with the change, not the repository.
- **Trunk-based development with feature flags**, so 15 teams don't block each other with long-lived branches.
- **Performance budgets** per route, with code splitting by route and feature so one team's dependencies don't slow everyone's pages.

**Shared concerns:**
- Routing and layout owned by the app shell.
- **State:** server state through a data-fetching library with caching, local UI state inside features, and very little global state (see State Management).
- **Contracts with the backend:** typed API clients generated from OpenAPI or GraphQL schemas.

**When to split further:** if teams need **independent deployment** with different release cadences, or truly independent technology choices, micro-frontends become worth their cost (the Micro-frontends topic covers choosing boundaries, and when not to split at all). Good module boundaries first make that split much easier.

**What the interviewer is looking for:**
A modular monolith first, team-aligned modules with enforced layers, a small owned shared kernel, affected-only CI and trunk-based delivery, performance budgets, and clear criteria for micro-frontends.

**Follow-ups:**
- Two teams need to change the same page. How do you organise it?
- How do you stop the shared kernel becoming a bottleneck?

**Red flags:**
- Jumping straight to micro-frontends for 15 teams.
- One huge shared folder with no ownership.

### How do you migrate a large legacy UI onto a new design system? {#ds-migration}

**Level:** Architect

**Model answer:**
**Plan it as a programme with measurable progress, not a rewrite.**

1. **Audit:** inventory the UI. Which components exist locally, how often each is used, hard-coded styles, and the pages with the most traffic. Tools that scan code for imports and styles give the numbers.
2. **Tokens first:** introduce semantic tokens and replace hard-coded colours, spacing and type through codemods and lint rules. This gives visual consistency fast and makes everything later cheaper.
3. **Prioritise components by reach:** the 10–15 components that make up most of the UI (buttons, inputs, selects, dialogs, tables) give most of the value.
4. **Allow both to coexist:** new and old components must work side by side, so the new system needs scoped styles (no global resets that break old pages) and compatible theming.
5. **Migrate by codemod where possible**, by hand where not, and by **page or flow** for visible consistency: finish checkout before starting account settings.
6. **New code uses the system only:** lint rules prevent new uses of legacy components.
7. **Retire legacy components** when usage reaches zero, and delete them.
8. **Track progress** publicly: the share of UI on system components and tokens, by team and by key flow.

**Make it fit product work:** the "boy scout" rule (migrate what you touch), migration sprints for key flows, and the design system team pairing with product teams on the hardest screens.

**Watch out for:** big-bang rewrites that stall halfway, two systems coexisting for years with no retirement plan, and visual regressions on pages nobody tests (add visual tests to key pages before migrating them).

**What the interviewer is looking for:**
An audit with numbers, tokens first, prioritising by reach, coexistence, codemods, page-by-page migration, preventing new legacy use, retirement and progress tracking.

**Follow-ups:**
- Product teams have no time for migration. How do you make progress?
- How do you handle legacy pages written in an older framework?

**Red flags:**
- Rewriting the whole frontend to adopt the design system.
- No plan to remove the old components.

### Which CSS strategy should a design system use, and why does it matter for performance? {#ds-css-strategy}

**Level:** Architect

**Model answer:**
The design system's styling approach is inherited by every product, so its performance and compatibility costs multiply.

| Approach | Strengths | Costs |
|---|---|---|
| **Runtime CSS-in-JS** (styles computed in JavaScript at render) | Dynamic styles, co-location, familiar to many teams | Runtime cost on every render, larger bundles, extra work for server rendering, and poor fit with React Server Components |
| **Zero-runtime CSS-in-JS** (extracted at build time) | Type-safe, co-located, plain CSS output | Build tooling complexity, less dynamic |
| **CSS Modules or plain CSS with custom properties** | No runtime, works with any framework and server rendering, theming through variables | Less co-location, naming discipline needed |
| **Utility classes** (Tailwind-style), configured from tokens | No runtime, small CSS, fast to build with | Long class lists, design constraints live in configuration, harder to version as an API |

**For a design system today, a common choice** is plain CSS or CSS Modules (or a zero-runtime tool) with **CSS custom properties from tokens** for theming. It has no runtime cost, works with server rendering and server components, and products can use it from any framework.

**Other performance concerns:**
- **Tree-shaking:** ES modules, `sideEffects` declared correctly, per-component entry points, so products only ship what they use.
- **CSS size:** per-component CSS loaded with the component, or one small shared stylesheet. Avoid shipping every component's CSS to every page.
- **Icons:** individual imports or a sprite, never one bundle of every icon.
- **Fonts:** few weights, `font-display` set, preloaded where critical.
- **Specificity and order:** keep specificity low (cascade layers help) so product overrides are predictable.

**What the interviewer is looking for:**
The trade-offs of each approach, the multiplied cost in a design system, compatibility with server rendering, and specific performance practices (tree-shaking, CSS size, icons, fonts, specificity).

**Follow-ups:**
- How would you migrate a system off runtime CSS-in-JS?
- How do products override design system styles safely?

**Red flags:**
- Choosing a styling library by fashion without considering server rendering.
- An icon package that ships thousands of icons to every page.

### Teams are ignoring or forking the design system. How do you turn it around? {#ds-rescue}

**Level:** Architect

**Model answer:**
**Find out why, with evidence:**
- **Talk to teams and look at the code:** which components they fork, what they change, and what they build locally instead.
- Common causes:
  - **Gaps:** the components teams need don't exist, or lack variants they need.
  - **Speed:** bugs and requests take months, so teams can't wait.
  - **Quality:** components are buggy, inaccessible or slow.
  - **Upgrade pain:** frequent breaking changes without codemods.
  - **Poor docs or discoverability:** teams don't know what exists.
  - **Fit:** the system doesn't work with their framework, server rendering or styling approach.
  - **Design drift:** designers use components in the design tool that don't exist in code, or vice versa.

**Fix the system, not the users:**
1. **Close the top gaps** found in forks: often 5–10 components or variants explain most forking.
2. **Fast lane:** a service level for bugs and small requests (days), and a contribution path so teams can fix things themselves.
3. **Bring forks back:** merge the best local changes into the system, then help teams move back with codemods.
4. **Make upgrades painless:** automated pull requests, codemods, fewer majors.
5. **Align design and code:** one inventory, kept in sync, reviewed together.
6. **Embed:** spend time in the teams with the most forks, building with them.
7. **Then set expectations:** once the system meets needs, agree that new UI uses it, with lint rules, and a clear exception process.

**Measure the recovery:** forks and local components falling, adoption and version currency rising, satisfaction scores, and time to resolve requests.

**What the interviewer is looking for:**
Diagnosing with evidence, the typical causes, fixing the system's gaps, speed and upgrade experience before mandating, absorbing forks, and measuring progress.

**Follow-ups:**
- Leadership wants to mandate the system immediately. What do you advise?
- One team's fork is better than the original. What do you do?

**Red flags:**
- Blaming teams for not following the rules.
- Mandating adoption while the system still has the gaps that caused forking.

## Cheat Sheet

### Foundations
- **Design system** — principles, tokens, components in code and design, patterns, documentation, and an owning team with a process.
- **Token layers** — primitive values, semantic roles, optional component tokens. Components use semantic tokens only.
- **Theming** — themes and brands remap semantic tokens, delivered as CSS custom properties per theme.
- **Good component API** — small, closed variants, composition for varied content, native behaviour, accessible by default.
- **Composition vs configuration** — configure small, stable components. Compose dialogs, cards, menus and tables, with recipes.
- **Build vs adopt** — adopt for internal tools, build on headless primitives for a custom brand, build fully for many products with a team.

### Delivery and architecture
- **Versioning** — separate packages, strict semver, change files and changelogs, deprecate before removing.
- **Breaking changes** — prefer additive changes. Otherwise measure usage, codemod, deprecate, help, then release the major.
- **Visual regression** — stories as fixtures, baselines approved in review, stable fonts, data and animations.
- **Contribution** — federated: propose, decide the home (core, labs, local), build with support, system team maintains.
- **Module boundaries** — layers with one-way dependencies, public entry points, no feature-to-feature imports, enforced in CI.
- **Adoption** — measure components, tokens, forks and version lag from code, then fix the causes.

### Revisit
- **Why semantic tokens?** — dark mode and rebrands become remapping, and intent is clear.
- **Dark mode** — not inverted colours: raised surfaces lighter, adjusted brand colours, contrast checked per theme.
- **Is a visual change breaking?** — when it can break product layouts, yes. Treat it as major or ship it behind a new variant.
- **Cross-framework** — share tokens, CSS and specifications. Choose between web components, per-framework packages or a headless core.
- **CSS strategy** — no-runtime CSS with custom properties suits server rendering and any framework.
- **15 teams, one product** — modular monolith with enforced boundaries before micro-frontends.
- **Forking** — gaps, speed, quality, upgrade pain or fit. Fix the system before mandating it.

## Further Reading

- [Brad Frost: Atomic Design](https://atomicdesign.bradfrost.com/) — the classic book on building interfaces from components and patterns.
- [DesignSystems.com](https://www.designsystems.com/) — Figma's collection of articles and case studies on building, scaling and governing design systems.
- [Design Tokens Community Group](https://www.designtokens.org/) — the shared format for design tokens and the tools that support it.
- [Style Dictionary](https://styledictionary.com/) — a build system that turns tokens into code for web, iOS and Android.
- [Storybook documentation](https://storybook.js.org/docs) — writing stories, docs pages and component tests.
- [React Aria](https://react-spectrum.adobe.com/react-aria/) — Adobe's accessible, headless component behaviour, a strong base for custom design systems.
- [Changesets](https://github.com/changesets/changesets) — versioning and changelogs for multi-package repositories.
- [Nx: enforce module boundaries](https://nx.dev/features/enforce-module-boundaries) — tag-based dependency rules for monorepos.
- [Feature-Sliced Design](https://feature-sliced.design/) — a methodology for layered frontend architecture with clear dependency rules.

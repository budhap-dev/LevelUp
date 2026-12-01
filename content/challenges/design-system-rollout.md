---
id: design-system-rollout
title: Roll out a design system across six teams and three frameworks
summary: Create a design system and get it adopted by 6 product teams using React, Angular and Vue, ahead of a brand refresh and an accessibility deadline.
area: frontend
level: Staff
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [design-systems-frontend-architecture, accessibility, micro-frontends, reactjs]
relatedQuestions:
  - design-systems-frontend-architecture#cross-framework-design-system
  - design-systems-frontend-architecture#token-pipeline
  - design-systems-frontend-architecture#ds-versioning
  - design-systems-frontend-architecture#ds-contribution-model
  - design-systems-frontend-architecture#ds-migration
  - design-systems-frontend-architecture#measuring-ds-adoption
  - accessibility#design-system-accessibility
  - accessibility#accessibility-remediation
  - micro-frontends#design-consistency
paths: [senior-to-staff]
lastReviewed: 2026-11-30
---

## Scenario

Corvid Insurance sells car, home and pet insurance online in the UK. Its customer-facing products are built by **6 product teams on 3 frontend stacks**:

| Team | Product | Stack |
|---|---|---|
| Car quote and buy | The highest-traffic journey | React (Next.js, server-rendered) |
| Home quote and buy | | React (Next.js) |
| Customer portal: policies | Manage policies, documents, renewals | Angular (since 2018) |
| Customer portal: claims | Make and track claims | Angular |
| Payments and billing | Embedded in both the journeys and the portal | Angular |
| Broker portal | Used by 900 brokers | Vue 3 |

There's no design system: no shared set of visual rules and ready-made, tested components that every product builds from. A UI (user interface) audit found **5 different button styles, 4 date pickers, 3 modal implementations** and 23 shades of the brand blue. An external accessibility audit found **140 WCAG 2.2 AA failures** (WCAG, the Web Content Accessibility Guidelines, is the standard for accessible web content, and level AA is the level most laws and regulators expect), 60% of them in custom form controls, date pickers and modals. Complaints from customers using screen readers (software that reads the page aloud for blind and partially sighted people) have reached the regulator's attention through the complaints process.

The marketing team has scheduled a **brand refresh in 12 months**: new colours, typography and shapes across every product. Today that would mean each team restyling its product by hand.

You're the staff engineer leading a newly formed design system team: **3 engineers and 2 designers**, with a product manager for half their time. The design team already works in a design tool with a shared library, which has also drifted from what's in code.

## Requirements

**Functional**

- Design tokens (named design decisions such as `color.action.primary` or `space.4`, stored once and turned into code for each platform), foundations (colour, type, spacing, icons) and core components usable by all 6 products on all 3 stacks.
- Components that meet WCAG 2.2 AA by default, including keyboard and screen-reader behaviour.
- The brand refresh delivered as far as possible through the design system rather than per-team restyling.
- Documentation and guidance for designers and engineers.

**Non-functional**

- **Server rendering:** the Next.js journeys are server-rendered for speed and search, and must stay so. Largest Contentful Paint (LCP, the time until the main content of a page is visible) on the quote pages must not get worse.
- **Accessibility:** the 140 audit failures fixed within 9 months, at least in the quote-and-buy and claims journeys, which the regulator cares about most.
- **Upgrades:** product teams should spend no more than a day a month keeping up with design system releases.
- **Adoption:** by month 12, the brand refresh should cover at least 90% of customer-facing screens without manual restyling.

## Constraints

- The product teams' roadmaps are full. Migration work must fit into their plans, and the design system team can pair with them but can't do all of it.
- Rewriting the Angular portal in React isn't planned for at least 2 years.
- The broker portal team is small (3 engineers) and has the least capacity.
- Corvid's chief technology officer (CTO) wants decisions that still make sense if the company later standardises on one framework.

## Deliverables

### 1. Token and component architecture

Design the token structure and pipeline, and how components are built and shared across React, Angular and Vue.

### 2. Distribution and versioning

Describe the packages, versioning, release process and how upgrades reach product teams.

### 3. Governance

Describe how decisions are made, how teams contribute, and how design and code stay in sync.

### 4. Migration plan

Plan the rollout across the 6 products, ahead of the accessibility and brand deadlines.

### 5. Adoption metrics

Define how you measure adoption and impact, with targets.

## Rubric

### Requirements and assumptions

Does the answer turn the deadlines and constraints into a plan?

- **1:** Treats it as "build a component library".
- **2:** Notes the deadlines, but not the server-rendering or team-capacity constraints.
- **3:** Plans around the brand refresh (tokens), the accessibility deadline (components causing most failures), server rendering and the teams' limited capacity.
- **4:** As 3, plus uses the brand refresh as the business case and forcing function, and sizes migration effort per product.

### Core design

Is the cross-framework architecture sound?

- **1:** Three separate libraries with nothing shared, or React only.
- **2:** Shared tokens, but components with no plan for server rendering or Angular forms.
- **3:** Layered tokens with a pipeline, framework-neutral CSS, and a reasoned choice for components (web components, which are browser-native custom elements that work in any framework; per-framework packages; or a headless core, meaning shared behaviour with no styling) that handles server rendering.
- **4:** As 3, plus integration details (Angular form controls, React server rendering, Vue), accessibility built into components and tested, and a design that still works if the company converges on one framework.

### Delivery and versioning

Will upgrades be cheap and safe?

- **1:** Copy-paste distribution.
- **2:** Packages, but no versioning policy.
- **3:** Separate packages, semver with change files, visual regression and accessibility tests, automated upgrade pull requests.
- **4:** As 3, plus codemods (scripts that rewrite code automatically, for example to replace hard-coded colours with tokens) per framework, a support policy, and a release cadence that keeps upgrades within a day a month.

### Trade-offs

Are the hard choices explicit?

- **1:** No alternatives.
- **2:** Lists options without choosing.
- **3:** Compares the component-sharing approaches, build versus adopt, and migration order.
- **4:** As 3, plus what's deliberately left out of scope, and what would change if Corvid standardised on React.

### Governance and adoption

Will teams use it and keep using it?

- **1:** Mandate it and move on.
- **2:** A contribution process with no support.
- **3:** A product approach with a roadmap, a federated contribution model, design and code kept in sync, and pairing with teams.
- **4:** As 3, plus a design council with product-team representation, service levels for bugs, lint rules for new code, and a plan for the low-capacity broker team.

### Metrics and migration plan

Is progress measurable and the plan realistic?

- **1:** No metrics or plan.
- **2:** Usage counts only.
- **3:** Component and token coverage per product, accessibility failures, version lag, satisfaction, with a phased plan.
- **4:** As 3, plus targets tied to the deadlines, how each metric is collected for all three frameworks, and how the plan adapts if a team falls behind.

## Hints

1. What has to be true for the brand refresh to be a token release? Which part of the system must exist first?
2. 60% of accessibility failures are in form controls, date pickers and modals. Where does that put those components in the roadmap?
3. Web components and server-rendered React don't always mix well. Which components really need shared behaviour, and which only need shared styles?
4. Angular forms expect form controls to implement a specific interface. What does that mean for a shared input component?
5. The broker team has 3 engineers and no spare time. What would make migrating cheap enough for them?

## Reference Solution

The system shares as much as possible **below** the frameworks: **tokens** and **CSS** that every stack uses, so the brand refresh becomes a theme change. Components come in two kinds. **CSS components** (buttons, typography, cards, alerts, simple inputs) are classes and markup conventions that work everywhere, including server rendering. **Behavioural components** (dialog, combobox, date picker, tabs, menus), where most accessibility failures live, are built once as **web components in light DOM** with thin wrappers for React, Angular and Vue. (Light DOM means the component's markup sits in the normal page, not hidden inside a shadow DOM, the browser feature that isolates a component's markup and styles.) Migration goes journey by journey, starting with car quote and buy, and the design system team pairs with every product team.

```mermaid
flowchart TD
  fig["Design tool variables<br/>and component library"] -->|"sync as pull requests"| tok["Tokens<br/>primitive, semantic, component<br/>themes: classic and refresh"]
  tok --> sd["Token pipeline<br/>CSS variables, TypeScript, Sass bridge"]
  sd --> css["@corvid/css<br/>foundations and CSS components"]
  css --> el["@corvid/elements<br/>web components for behaviour:<br/>dialog, combobox, date picker, tabs"]
  el --> r["@corvid/react<br/>thin wrappers"]
  el --> a["@corvid/angular<br/>wrappers with form control support"]
  el --> v["@corvid/vue<br/>types and v-model"]
  css --> r
  css --> a
  css --> v
  r --> p1["Car and home<br/>quote and buy (Next.js)"]
  a --> p2["Policies, claims,<br/>payments (Angular)"]
  v --> p3["Broker portal (Vue)"]
```

### Token and component architecture

**Tokens:**
- Stored as JSON in the design system repository, with **primitive**, **semantic** and a few **component** tokens. Design-tool variables sync into the repository as pull requests that designers and engineers review together.
- **Two themes from day one:** `classic`, which reproduces today's brand (so adopting tokens changes nothing visually), and later `refresh`, the new brand. Switching a product to the new brand means changing one attribute (`data-theme="refresh"`).
- A **token pipeline** (Style Dictionary or similar) generates CSS custom properties per theme, TypeScript constants, and a **Sass bridge** that maps the Angular portal's existing Sass variables onto tokens, so legacy styles follow the theme before they're migrated.
- Continuous integration (CI, the checks that run on every change) verifies references, naming and **contrast** for every declared text and background pair in both themes.

**CSS components** (`@corvid/css`): foundations (type scale, spacing, grid, focus styles) and simple components as classes with documented markup: button, link, badge, card, alert, form field layout, text input styling. They have no JavaScript, so they render on the server in Next.js and work identically in Angular and Vue. **Cascade layers** keep specificity low so product overrides are predictable.

**Behavioural components** (`@corvid/elements`): about 8 components whose accessibility depends on complex behaviour: dialog, combobox and select, date picker, tabs, menu, tooltip, accordion and toast. They're built once with **Lit** (a small library for writing web components), following the WAI-ARIA Authoring Practices patterns (the W3C's guide to how each kind of widget should behave for keyboard and screen-reader users), and rendered in **light DOM**, so global styles, labels and form association work normally and markup can be server-rendered and then enhanced.

**Framework integration:**
- **React and Next.js:** thin wrappers (React 19 handles custom element properties and events natively, and older React versions use a wrapper helper). The server renders the light-DOM markup or an accessible fallback (a native input for the date picker), and the element upgrades on the client, so there's no layout shift and no loss of server rendering. Static CSS components keep Largest Contentful Paint unchanged.
- **Angular:** wrapper directives implement **`ControlValueAccessor`**, so the combobox and date picker work with reactive forms and validation like native inputs. `CUSTOM_ELEMENTS_SCHEMA` is limited to the wrapper module.
- **Vue:** custom elements work natively. The package adds type declarations and `v-model` support.

**Accessibility is part of each component's definition:** a written specification (roles, keyboard interactions, focus behaviour, announcements), automated axe checks and keyboard interaction tests for every story, and a screen-reader test pass by the accessibility specialist before a component is marked stable.

**If Corvid later standardises on React:** tokens and CSS stay as they are, the web components keep working in React, and individual components can be replaced by React-native versions behind the same wrapper API if needed. Nothing has to be rebuilt to make the move.

### Distribution and versioning

**Packages** from one monorepo: `@corvid/tokens`, `@corvid/css`, `@corvid/icons` (individual SVG imports), `@corvid/elements`, and the wrappers `@corvid/react`, `@corvid/angular` and `@corvid/vue`. Products install only what they need: the broker portal might start with tokens and CSS only.

**Versioning:**
- Semantic versioning with a **change file in every pull request** (Changesets), generating changelogs. Wrapper packages version together with `@corvid/elements`.
- **Major** for removed or renamed APIs, changed markup that products may style, token renames, and visual changes that can break layouts.
- **At most two majors a year.** The current and previous major are supported for 6 months after a new major.
- **Deprecate first:** development warnings and documentation, with removal in the next major.

**Release process:**
- **Releases every two weeks**, with patch releases for urgent fixes.
- CI runs unit, interaction and **axe** tests, **visual regression** on every story in both themes, a **server-rendering smoke test** in a small Next.js fixture app, and bundle-size budgets.
- **Automated upgrade pull requests** (Renovate) in all 6 repositories, with the changelog. Minor and patch upgrades are designed to merge without changes.
- **Codemods per framework** for breaking changes: jscodeshift for React, **Angular schematics through `ng update`** for the Angular apps, and scripted changes for Vue templates. Each is tested against the real product repositories before release.

That keeps the requirement of **no more than a day a month** for teams to stay current: most months need only a merged pull request.

### Governance

- **The design system is a product.** The team keeps a public roadmap driven by the audit, the accessibility findings, the brand deadline and requests from teams.
- **Design council** every two weeks: the design system lead and designer, one designer and one engineer from each product area (quote and buy, portal, brokers), and an accessibility specialist. It decides new components, breaking changes and exceptions, recorded in a public decision log.
- **Federated contribution:** a short proposal for new components (use case, evidence that more than one product needs it, design), a **labs package** for components that aren't ready for the core, and pairing with the design system team for the first few contributions. The design system team maintains what's merged.
- **Service levels:** accessibility and blocking bugs fixed within 2 working days, other bugs within 2 weeks, proposals answered within a week.
- **Design and code in sync:** the design-tool library and code use the same component names, variants and tokens. A component status page shows for each component: design ready, code per framework, documentation, accessibility tested.
- **Guardrails in product code:** lint rules (Stylelint for hard-coded colours and spacing, template lint rules for raw date inputs and custom modals) apply to **new and changed code**, with an exception process.
- **Support:** office hours twice a week, a shared channel, and design system engineers embedded in product teams for 2–3 weeks during each product's main migration.

### Migration plan

| Months | Work |
|---|---|
| **0–2** | Audit each repository (components, colours, spacing) with scanners for JSX (React's HTML-like syntax), Angular templates and Vue files. Tokens with the `classic` theme, the CSS foundations and the pipeline. **Token codemods** for each stack replace hard-coded values with tokens, with no visual change, verified by visual tests. The Sass bridge for the Angular portal |
| **2–5** | The accessibility-critical components first: text field, select and combobox, checkbox and radio, **date picker**, **dialog**, button. **Car quote and buy migrates first** (highest traffic, regulator focus), with two design system engineers embedded. Then **claims** |
| **5–8** | Home quote and buy, the policies portal and payments. Remaining components: tabs, accordion, alerts, tables, toasts. Remaining audit failures fixed in the journeys. **External re-audit in month 9** |
| **6–10** | **Broker portal**, with the design system team doing most of the work in pairs with the 3-person broker team: tokens and CSS components first (cheap, immediate brand coverage), then the behavioural components where its forms need them |
| **10–11** | The `refresh` theme built and checked through visual regression across every product, behind a flag. Unmigrated legacy screens pick up the new brand through the Sass bridge and tokens, with manual fixes only where they don't |
| **12** | Brand launch: each product switches its theme attribute, coordinated with marketing |

**Effort per product team:** about 1–2 weeks for the token codemod and review, and 4–8 team-weeks for components on key journeys, spread over two quarters and planned with each product manager. The design system team covers about a third of that through pairing.

**If a team falls behind by more than a month:** re-plan with its product manager, add pairing time, and prioritise tokens and the accessibility-critical components on its key journeys, deferring less important screens. Tokens alone still let the brand refresh reach those screens.

### Adoption metrics

| Metric | How it's collected | Target |
|---|---|---|
| **Token coverage**: share of colour, spacing and type declarations using tokens | Stylelint reports per repository in CI | 95% in quote and buy by month 5, every product by month 10 |
| **Component coverage**: share of buttons, inputs, dialogs and other interactive elements on key screens that come from the system | Static analysis of JSX, Angular templates and Vue files, run weekly | 80% on key journeys by month 9 |
| **Brand readiness**: share of screens that render correctly in the `refresh` theme | Visual regression runs of every product under the new theme | 90% by month 12 |
| **Accessibility**: open audit failures, axe violations per product in CI | Audit tracker, CI reports | 140 to 0 in quote and buy and claims by month 9 |
| **Duplicates**: local date pickers, modals and button styles remaining | Code scans | Zero by month 10 |
| **Currency**: majors behind, days to merge upgrade pull requests | Dependency data from the repositories | No product more than one major behind, median under 14 days |
| **Experience**: satisfaction of designers and engineers, time to build a new form page | Quarterly survey, team estimates | 7 out of 10 or better, form pages built in half the time |
| **Performance**: Largest Contentful Paint on quote pages, bundle size | Real-user monitoring, CI budgets | No regression |

Metrics are published on a dashboard by team, used to find where the system is failing teams, not to rank them.

### Trade-offs taken

- **CSS components plus web components for behaviour, rather than three native libraries:** one implementation for the hard, accessibility-critical parts with 3 engineers, at the cost of wrapper work and some framework-integration care.
- **Light DOM rather than shadow DOM:** works with server rendering, global styles, labels and forms, at the cost of weaker style encapsulation (managed with cascade layers and naming).
- **Build rather than adopt an existing system:** Corvid's brand and three stacks rule out a single off-the-shelf kit, but the components follow established accessible patterns rather than inventing behaviour.
- **Tokens before components:** gives the brand refresh its reach early, but visual consistency of behaviour comes later.
- **Journeys in order of traffic and regulatory risk:** the broker portal comes last, accepting that brokers see the old components longer.
- **Out of scope:** the mobile apps (tokens are generated for them, but adoption is a later phase), and a rewrite of the Angular portal.
- **If Corvid standardised on React now:** the plan would still share tokens and CSS, but behavioural components might be built directly in React on a headless library, with the Angular portal kept on CSS components until its rewrite.

## Common Mistakes

- A React-only library that leaves the Angular and Vue products, and half the customers, out.
- Starting with a long list of components instead of tokens, so the brand refresh still needs manual restyling.
- Web components in shadow DOM that break server rendering, label association or Angular forms.
- Treating accessibility as a later audit rather than part of each component's definition and tests.
- Mandating adoption without pairing, codemods or a plan for low-capacity teams.
- No versioning policy, so teams pin old versions to avoid surprises.
- Design-tool components and coded components that drift apart again.
- Measuring adoption by package downloads instead of coverage on real screens.
- Ignoring server rendering performance on the highest-traffic journey.

---
name: scrapingma-ui-standards
description: Standardize Scraping.ma React pages by composing existing buttons, pricing cards, the comparison table, learn-more cards, discover/video cards, and the footer. Use for any Scraping.ma page UI work.
---

# Scraping.ma UI Standards

Use this guide when a Scraping.ma page needs a CTA, pricing card(s), plan comparison, related-content cards, a discover/video list, or the public footer.

Compose the shared components below. Do not recreate their markup, icons, styles, or nearly identical page-local variants.

## Typography and visual tokens

Use the existing site typography. Do not introduce a new font family.

- Body copy, UI labels, navigation, and buttons: `var(--font-geist), Arial, sans-serif`.
- Headings and card titles: `Georgia, "Times New Roman", serif`.
- Standard reusable-button label: inherit the surrounding UI family with `12px`, `700` weight, and `1.2` line-height. Use the button components rather than setting these values locally.
- Body copy: use the established readable range of `13px`–`16px` and a line-height around `1.65`–`1.75`.
- Kicker/eyebrow text: `10px`, uppercase only when the existing section pattern uses it, `800` weight, and restrained letter spacing.

Only use the established palette below for new UI. Do not introduce a new hex, RGB, HSL, named color, gradient color, or arbitrary opacity color without explicit user approval.

| Purpose | Token / color |
| --- | --- |
| Primary action green | `#177B5B` and `--primary: #00A76F` |
| Primary dark green | `#007867` |
| Primary light green | `#5BE49B` |
| Primary subtle green | `#C8FAD6` |
| Main heading/ink | `#203A30`, `#18352B`, and `--ink: #1C252E` |
| Muted body text | `#5D6B64` and `--muted: #637381` |
| Borders and dividers | `#DCE5E0` and `--line: #DFE3E8` |
| White surface | `#FFFFFF` |
| Footer and utility-bar dark surface | `#18352B` |

New sections and icons must have a white (`#FFFFFF`) background or no background. Do not add colored, tinted, gradient, or dark background fills to a section or icon. The only allowed exceptions are the existing footer and utility bar, which use `#18352B`; do not add other exceptions unless the user explicitly requests one.

## Images and accessibility

Every new `<img>` must include both `alt` and `title` attributes with concise, accurate text. For a genuinely decorative image, use empty `alt=""` and `title=""` and ensure it is not the only way important information is conveyed.

Do not use an image as a substitute for text that can be rendered as real text. Preserve existing image `alt` and `title` values unless the task is specifically to correct them.

## Inspect the shared component first

- Buttons: `src/components/Buttons.tsx`
- Pricing cards: `src/components/PlanCards.jsx`
- Plan comparison: `src/components/PlanComparisonTable.jsx`
- Learn-more cards: `src/components/LearnMoreCard.jsx` and `src/components/LearnMoreCardList.jsx`
- Discover/video cards: `src/components/DiscoverVideoCard.jsx` and `src/components/DiscoverVideoList.jsx`
- Footer: `src/components/layout/SiteFooter.jsx`

Preserve component APIs and CSS hooks unless the task explicitly requires evolving the shared component. When an API needs an improvement, update the shared component once and validate its consumers instead of creating a page-specific alternative.

## Buttons

Use exports from `src/components/Buttons.tsx` for all new standard CTA UI. They own the shared label typography and icon treatment.

- `PrimaryButton`: filled primary CTA with a right chevron. Use for main actions, checkout/payment links, forms, and primary conversion actions.
- `PrimaryTextButton`: filled primary CTA without an icon. Use only when text-only is explicitly requested.
- `SecondaryButton`: outlined secondary CTA with a right chevron.
- `SecondaryTextButton`: outlined secondary CTA without an icon.
- `SecondaryVideoButton`: outlined secondary CTA with a filled play triangle. Use for video actions.
- `LearnMoreButton`: inline text CTA with a right chevron.
- `LearnMoreTextButton`: inline text CTA without an icon.

Pass `href` for links; omit it for native buttons. Standard link/button props such as `target`, `rel`, `type`, `disabled`, `onClick`, and ARIA attributes are supported.

Retain an established layout hook through `className` when replacing legacy markup:

```jsx
<PrimaryButton className="pricing-link" href={checkoutUrl} target="_blank" rel="noreferrer">
  Payer avec Stripe
</PrimaryButton>
```

Do not hand-write `className="btn"`, local chevron SVGs, arrow spans, or play glyphs when one of these variants applies.

## Pricing cards

Use `PlanCards` for every plan-card group or standalone plan card. The canonical data lives in `src/data/plans.js`.

```jsx
import PlanCards from "../components/PlanCards";

<div className="pricing-grid"><PlanCards /></div>
```

- `<PlanCards />` renders all standard plans.
- `<PlanCards plan={plan} />` renders a single standard card.
- Use `plans`, `className`, and `featuredSlug` only for the containing layout.

Plan-card CTAs are already standardized primary buttons. Keep a plan’s `action` and `href` in data rather than rebuilding the CTA in page markup.

## Plan comparison

Use `PlanComparisonTable` for plan/feature comparisons. Do not create a page-local table, columns, status marks, or status labels.

```jsx
import PlanComparisonTable from "../components/PlanComparisonTable";

<PlanComparisonTable />
```

The standard table is text-only by default. Set `showStatusIcons` only when icons are explicitly required.

## Learn-more cards

Use `LearnMoreCardList` for related features, services, options, or any icon/title/summary/detail-link card grid. It maps `LearnMoreCard` internally.

```jsx
import LearnMoreCardList from "../components/LearnMoreCardList";

<LearnMoreCardList cards={cards} isArabic={isArabic} />
```

Each item must provide:

```jsx
{
  slug: "stable-key",
  icon: <IconComponent />,
  title: "Card title",
  summary: "Short description",
  path: "/destination",
  featured: false, // optional
  actionLabel: "En savoir plus", // optional
}
```

`path` is always the French/base route, without `/ar`; `LearnMoreCard` adds the Arabic prefix when `isArabic` is true. Set `actionLabel` for contextual labels such as `Découvrir le service` and `Découvrir l’option supplémentaire`.

The shared icon is transparent and left-aligned. Do not add a local icon background, center the icon, add a local arrow, or create another related-card component. To change only the grid wrapper, pass `className` to `LearnMoreCardList`.

Put repeated item data in a data module rather than embedding repeated objects in JSX. `src/data/homeFeatureCards.jsx` is the homepage example.

## Discover/video cards

Use `DiscoverVideoList` for the standardized horizontal icon + discovery CTA + optional video CTA cards. It maps `DiscoverVideoCard` internally.

```jsx
import DiscoverVideoList from "../components/DiscoverVideoList";

<DiscoverVideoList
  cards={cards}
  className="discover-video-list"
  isArabic={isArabic}
  onOpenVideo={(card) => setActiveVideo({ title: card.title, url: card.video })}
/>
```

Items normally provide `id`, `slug`, `icon`, `title`, `description`, `path` or `href`, `discoverLabel`, `video`, and `videoLabel`. They may also provide `price`, `points`, and `iconType: "service"` for the shared service icon resolver.

`DiscoverVideoCard` already uses `PrimaryButton` and `SecondaryVideoButton`. Do not recreate those actions or replace the video play triangle with a generic arrow.

## Footer

Use `SiteFooter` on public pages; do not recreate footer columns, links, contact details, or legal navigation.

```jsx
import SiteFooter from "../components/layout/SiteFooter";

<SiteFooter homePrefix={homePrefix} isArabic={isArabic} />
```

Set `isHome` only when internal footer anchors should resolve on the current homepage.

## Implementation workflow

1. Find an existing page with the same section type and mirror its component composition.
2. Add or extend a data module for repeated content.
3. Render that data through the standardized component; do not copy component JSX or internal CSS.
4. Preserve Arabic routing by storing base paths and passing `isArabic` to reusable cards.
5. Limit page CSS to section spacing and outer layout; do not override shared card/button internals.
6. Run `npm.cmd run build` after the change.

## Never duplicate

Do not add page-local versions of:

- filled, outlined, learn-more, or video CTA markup;
- pricing-plan cards or payment CTA markup;
- plan-comparison tables or status displays;
- icon/title/summary/detail-link grids;
- discover/video cards;
- the public footer.


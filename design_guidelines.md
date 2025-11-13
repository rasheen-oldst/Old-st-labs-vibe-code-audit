# Buybill Company Profile - Insight Hub Design Guidelines

## Design Approach
Drawing inspiration from Linear's precision, Stripe's professionalism, and modern B2B dashboards. This is an information-dense, trust-focused layout that balances authority with approachability.

## Typography System
- **Font Stack**: Inter (primary), system-ui fallback
- **Scale**: Base 16px → Headings: 48px/32px/24px/20px → Body: 16px → Small: 14px → Captions: 12px
- **Weights**: Regular (400) for body, Medium (500) for labels, Semibold (600) for headings
- **Line Heights**: 1.2 for headings, 1.6 for body text
- **Letter Spacing**: -0.02em on large headings for refinement

## Spacing System
Use Tailwind units: **2, 4, 6, 8, 12, 16, 24** for consistent rhythm. Sections use py-16 to py-24, components use p-6 to p-8.

## Layout Architecture

### Hero Section (30vh minimum)
- **Background**: Company cover image (professional office, team collaboration, or abstract corporate visual) with dark overlay (40% opacity using Off-Black)
- **Content**: Left-aligned within max-w-7xl container
  - Company logo (h-16)
  - Company name (48px, Semibold)
  - Tagline/industry descriptor (20px, Slate color)
  - Key metrics row: 3-column grid showing (Years Active | Employees | Revenue/Funding) with icons
  - Primary CTA button with blurred background (backdrop-blur-md, white text on semi-transparent Clover green)

### Main Content Area (Two-Column: 2/3 + 1/3)
**Left Column - Tabbed Content**
- Tab navigation: Horizontal pills with Clover green active state, hover with Mint background
- Tabs: About | Compliance | Gallery
- Tab panels with generous padding (p-8)
- **About**: Rich text with section headings, bullet lists for key points, subsections for mission/vision/values
- **Compliance**: Certification cards (2-column grid), each showing badge icon, cert name, issue date, expiry
- **Gallery**: 3-column masonry grid of company images (products, team, facilities)

**Right Column - Sticky Sidebar**
- Position: sticky top-24
- **Action Card** (first): Contact/Request Info buttons stacked vertically, full-width, Clover green primary
- **Compliance Metrics Card**: Circular progress indicators for compliance scores, list of active certifications with check icons
- **Quick Stats Card**: Key business metrics in clean rows with labels and bold numbers
- Gap between cards: 6 units

### Trust Badges Strip
Full-width Off-White background section before footer, centered max-w-6xl container, horizontal scroll on mobile, badges display: certifications, partnerships, awards (grayscale logos with hover color reveal).

## Component Specifications

**Cards**: Rounded-lg (8px), border in Slate at 20% opacity, Off-White background, subtle shadow on hover
**Buttons**: h-12, px-6, rounded-md, font-medium, Clover green primary, Off-White on hover transforms to Mint with Off-Black text
**Tabs**: h-10, px-4, rounded-full, transition all properties
**Icons**: 20px standard size, Heroicons library, Slate color for inactive, Clover green for active states
**Badges**: Inline-flex, px-3, py-1, rounded-full, Mint background with Clover green text

## Images

### Hero Image
Large, high-quality cover image spanning full width, 30vh minimum height. Suggested: Professional corporate environment shot, team collaboration, or modern office space. Should convey professionalism and scale. Must support dark overlay for text contrast.

### Gallery Images
9-12 images in About tab's Gallery section: mix of product shots, team photos, office facilities, events. Maintain 4:3 or 16:9 aspect ratio, ensure proper optimization for fast loading.

### Company Logo
SVG or high-res PNG with transparency, displayed at h-16 in hero, h-8 in sidebar.

## Content Density Strategy
Hero focuses attention, main area information-rich but scannable with clear visual breaks. Sidebar provides persistent actions and quick insights. Generous whitespace between major sections (24 units) while keeping related content grouped tightly (4-6 units).

## Accessibility
WCAG AA minimum: Off-Black on Off-White (21:1), Clover green requires white text (4.5:1+). All interactive elements 44px minimum touch target, semantic HTML structure, focus indicators using Clover green outline.
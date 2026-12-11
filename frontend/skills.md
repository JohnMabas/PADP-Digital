# PADP Digital — Frontend Engineering Specification

> **Permanent reference document for all frontend development.**
> Read this file before beginning any implementation phase.
> Do not modify this document without explicit authorisation.

---

## Table of Contents

1. [Project Purpose and Frontend Responsibilities](#1-project-purpose-and-frontend-responsibilities)
2. [Confirmed Frontend Technology Stack](#2-confirmed-frontend-technology-stack)
3. [Next.js Architecture](#3-nextjs-architecture)
4. [Folder and Component Organisation](#4-folder-and-component-organisation)
5. [TypeScript Conventions](#5-typescript-conventions)
6. [Tailwind CSS Conventions](#6-tailwind-css-conventions)
7. [Design System](#7-design-system)
8. [Colour and Typography Standards](#8-colour-and-typography-standards)
9. [Responsive Design](#9-responsive-design)
10. [Accessibility](#10-accessibility)
11. [Public Homepage](#11-public-homepage)
12. [About Page](#12-about-page)
13. [Announcements Page](#13-announcements-page)
14. [Agricultural Information Centre](#14-agricultural-information-centre)
15. [Authentication Pages](#15-authentication-pages)
16. [Google OAuth Integration](#16-google-oauth-integration)
17. [Secure Session Handling](#17-secure-session-handling)
18. [Role-Specific Dashboards](#18-role-specific-dashboards)
19. [Administration Interfaces](#19-administration-interfaces)
20. [Department Management](#20-department-management)
21. [Staff Management](#21-staff-management)
22. [Geographical Management](#22-geographical-management)
23. [Farmer Registration and Management](#23-farmer-registration-and-management)
24. [Extension Service Interfaces](#24-extension-service-interfaces)
25. [Agricultural Input Management](#25-agricultural-input-management)
26. [Programme Management](#26-programme-management)
27. [Reporting and Analytics](#27-reporting-and-analytics)
28. [Notifications](#28-notifications)
29. [Gemini Multilingual Interface](#29-gemini-multilingual-interface)
30. [AI-Assisted Search](#30-ai-assisted-search)
31. [Customer Care Interfaces](#31-customer-care-interfaces)
32. [USSD Administration Interfaces](#32-ussd-administration-interfaces)
33. [Email Notification Preferences](#33-email-notification-preferences)
34. [API Integration](#34-api-integration)
35. [Form Validation and Error Handling](#35-form-validation-and-error-handling)
36. [Loading and Empty States](#36-loading-and-empty-states)
37. [Data Management and Fetching](#37-data-management-and-fetching)
38. [Performance Optimisation](#38-performance-optimisation)
39. [Security Requirements](#39-security-requirements)
40. [Cookie Consent Interface](#40-cookie-consent-interface)
41. [Privacy Policy](#41-privacy-policy)
42. [Cookie Policy](#42-cookie-policy)
43. [Terms of Use](#43-terms-of-use)
44. [Frontend Testing](#44-frontend-testing)
45. [MVP Acceptance Criteria](#45-mvp-acceptance-criteria)
46. [Phase-by-Phase Development Roadmap](#46-phase-by-phase-development-roadmap)
47. [Permanent Development Rules](#47-permanent-development-rules)

---

## 1. Project Purpose and Frontend Responsibilities

### Platform identity

PADP Digital is an integrated agricultural management and extension platform built to support the **Plateau Agricultural Development Programme (PADP)** in Plateau State, Nigeria. The frontend presents operational interfaces for Programme Managers, departmental heads, zonal officers, field extension officers, input officers, monitoring officers, registration officers, customer care staff and farmers.

> **Important:** PADP Digital is a prototype platform in active development. The frontend must not present itself as an officially adopted PADP government system until PADP validates it and formally authorises deployment.

### Frontend responsibilities

The frontend is responsible for:

- Presenting a professional, institutionally appropriate interface that serves agricultural operations.
- Communicating with the backend API over HTTPS. All data, authentication and business logic live on the backend.
- Rendering role-appropriate views based on the authenticated user's role, as confirmed by the backend session.
- Never making role or permission decisions independently. The backend is the sole authority on access.
- Presenting accurate data from the API. No hardcoded statistics, fake dashboard numbers or placeholder content in production.
- Managing loading, error and empty states gracefully at all times.
- Providing accessible, responsive, mobile-aware interfaces for field use.
- Managing cookie consent and linking to privacy, cookie and terms pages.
- Integrating AI translation and multilingual assistance through secure backend endpoints.

---

## 2. Confirmed Frontend Technology Stack

| Concern | Technology | Purpose |
|---|---|---|
| Framework | Next.js (App Router, latest LTS) | Server-side rendering, routing, API integration |
| Language | TypeScript (strict mode) | Type-safe frontend code |
| Styling | Tailwind CSS | Utility-first styling |
| API communication | Backend REST API over HTTPS | All data operations |
| Authentication | Google OAuth via backend | User sign-in |
| Session handling | HTTP-only cookie from backend | Session state |
| Image delivery | Cloudinary URLs from backend API | Optimised image delivery |
| AI functionality | Backend endpoints (Gemini on server) | Multilingual, search |

Do not add additional state management libraries (Redux, Zustand, Jotai) unless the application state complexity genuinely requires it. Use React's built-in state and context for MVP. Document the reason clearly if a library is added.

Do not add UI component libraries (Material UI, shadcn/ui, Chakra UI) as the primary design system. The design is built with Tailwind CSS and bespoke components to ensure the interface looks like PADP Digital, not like a generic UI kit.

Small, focused utility libraries (e.g., `date-fns`, `recharts`, `react-table`) are acceptable where they solve a clear problem and do not conflict with the design system.

---

## 3. Next.js Architecture

### App Router

Use the Next.js **App Router** (`app/` directory). Do not use the Pages Router.

### Rendering strategy

| Page type | Rendering | Reason |
|---|---|---|
| Public marketing pages | Static generation (SSG) | Maximum performance; content changes rarely |
| Public information pages (advisories, announcements) | Incremental Static Regeneration (ISR) with revalidation | Relatively stable; benefits from CDN caching |
| Authenticated dashboards and data pages | Server Components with server-side data fetch | Fresh data; security-appropriate rendering |
| Interactive forms and real-time interactions | Client Components | User input requires client-side state |

### Route structure

```
app/
├── (public)/                  # Public routes — no authentication required
│   ├── page.tsx               # Homepage
│   ├── about/page.tsx
│   ├── announcements/page.tsx
│   ├── announcements/[slug]/page.tsx
│   ├── information/page.tsx
│   ├── information/[slug]/page.tsx
│   ├── privacy/page.tsx
│   ├── cookies/page.tsx
│   └── terms/page.tsx
├── (auth)/                    # Authentication routes
│   ├── login/page.tsx
│   └── logout/page.tsx        # Calls backend logout endpoint, then redirects
├── (dashboard)/               # Authenticated application routes
│   ├── layout.tsx             # Authenticated layout: sidebar, header, notifications
│   ├── dashboard/page.tsx     # Redirects to role-appropriate dashboard
│   ├── admin/
│   │   ├── users/page.tsx
│   │   ├── departments/page.tsx
│   │   ├── zones/page.tsx
│   │   ├── blocks/page.tsx
│   │   ├── cells/page.tsx
│   │   └── settings/page.tsx
│   ├── farmers/
│   │   ├── page.tsx
│   │   ├── register/page.tsx
│   │   └── [farmerId]/page.tsx
│   ├── extension/
│   │   ├── visits/page.tsx
│   │   ├── visits/new/page.tsx
│   │   ├── visits/[visitId]/page.tsx
│   │   ├── advisories/page.tsx
│   │   └── queries/page.tsx
│   ├── inputs/
│   │   ├── catalogue/page.tsx
│   │   ├── stores/page.tsx
│   │   ├── programmes/page.tsx
│   │   ├── applications/page.tsx
│   │   └── inventory/page.tsx
│   ├── programmes/
│   │   ├── page.tsx
│   │   └── [programmeId]/page.tsx
│   ├── reports/
│   │   ├── farmers/page.tsx
│   │   ├── extension/page.tsx
│   │   ├── inventory/page.tsx
│   │   └── programmes/page.tsx
│   ├── notifications/page.tsx
│   ├── search/page.tsx
│   ├── customer-care/
│   │   ├── tickets/page.tsx
│   │   └── tickets/[ticketId]/page.tsx
│   └── profile/page.tsx
└── api/                       # Next.js Route Handlers (proxy or utility only)
    └── auth/
        └── [...]/route.ts     # Only if needed for OAuth callback proxying
```

### Authentication gate

The `(dashboard)` layout server component reads the session cookie, validates it against the backend, and redirects unauthenticated users to `/login`. It attaches the user's role and profile to the layout context.

Never trust role data from the frontend cookie. The backend session validation is the authority.

---

## 4. Folder and Component Organisation

```
frontend/
├── app/                          # Next.js App Router pages and layouts
├── components/
│   ├── ui/                       # Primitive reusable components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Select.tsx
│   │   ├── Textarea.tsx
│   │   ├── Checkbox.tsx
│   │   ├── Badge.tsx
│   │   ├── Card.tsx
│   │   ├── Table.tsx
│   │   ├── Pagination.tsx
│   │   ├── Modal.tsx
│   │   ├── Drawer.tsx
│   │   ├── Tooltip.tsx
│   │   ├── Alert.tsx
│   │   ├── Spinner.tsx
│   │   └── EmptyState.tsx
│   ├── layout/                   # Layout components
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   ├── PublicNav.tsx
│   │   └── BreadcrumbNav.tsx
│   ├── forms/                    # Form components
│   │   ├── FarmerRegistrationForm.tsx
│   │   ├── ExtensionVisitForm.tsx
│   │   ├── InputApplicationForm.tsx
│   │   ├── StockReceiptForm.tsx
│   │   └── ...
│   ├── dashboard/                # Dashboard-specific components
│   │   ├── StatCard.tsx
│   │   ├── MetricGroup.tsx
│   │   ├── InventoryStatusPanel.tsx
│   │   └── ActivityFeed.tsx
│   ├── charts/                   # Data visualisation
│   │   ├── ApplicationStatusChart.tsx
│   │   ├── StockMovementChart.tsx
│   │   └── FarmerCoverageChart.tsx
│   ├── farmers/
│   │   ├── FarmerCard.tsx
│   │   ├── FarmerTable.tsx
│   │   └── FarmerProfileDetail.tsx
│   ├── inputs/
│   │   ├── ApplicationTable.tsx
│   │   ├── AllocationCard.tsx
│   │   └── StockLedgerTable.tsx
│   ├── notifications/
│   │   ├── NotificationBell.tsx
│   │   └── NotificationList.tsx
│   └── search/
│       └── GlobalSearch.tsx
├── lib/
│   ├── api/                      # API client functions
│   │   ├── client.ts             # Base fetch wrapper
│   │   ├── auth.ts
│   │   ├── farmers.ts
│   │   ├── inputs.ts
│   │   └── ...
│   ├── auth/
│   │   └── session.ts            # Session reading utilities
│   ├── hooks/                    # Custom React hooks
│   │   ├── useCurrentUser.ts
│   │   ├── useFarmers.ts
│   │   ├── useNotifications.ts
│   │   └── ...
│   └── utils/
│       ├── formatDate.ts
│       ├── formatCurrency.ts     # Naira formatting if needed
│       └── cn.ts                 # Tailwind class merging utility
├── types/
│   ├── api.types.ts              # API response types (mirrors backend)
│   ├── auth.types.ts
│   └── shared.types.ts
├── public/
│   ├── images/                   # Static images
│   └── icons/
├── styles/
│   └── globals.css               # Tailwind base + custom CSS variables
├── .env.example
├── .eslintrc.json
├── .prettierrc
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## 5. TypeScript Conventions

- Use `strict: true` in `tsconfig.json`. All files must compile without errors.
- Never use `any`. Use `unknown` for genuinely unknown values and narrow with type guards or Zod at API boundaries.
- Define explicit types for all API response shapes in `types/api.types.ts`. These should mirror the backend response structure.
- Use `interface` for object shapes that represent data structures. Use `type` for unions and computed types.
- Server Components are `async` functions. Client Components are marked `'use client'` at the top.
- Do not use `React.FC` as a type for components. Define props interfaces directly and use function declarations.

```typescript
// Correct
interface FarmerCardProps {
  farmer: Farmer;
  onSelect?: (farmerId: string) => void;
}

export function FarmerCard({ farmer, onSelect }: FarmerCardProps) { ... }
```

- Avoid prop drilling beyond two levels. Use React Context or co-location to manage shared state.
- API types should be shared from a single definition. Never duplicate types that represent the same backend entity.

---

## 6. Tailwind CSS Conventions

### Configuration

The Tailwind configuration (`tailwind.config.ts`) extends the default theme with:
- Custom colour palette (PADP design system colours).
- Custom font family (Inter for body, appropriate weight classes).
- Custom spacing or size tokens where the default scale is insufficient.
- Custom `screens` only if the default breakpoints are genuinely inadequate.

### Class organisation

Order Tailwind classes consistently: layout → sizing → spacing → typography → colours → borders → effects → states.

Use the `cn()` utility (a wrapper around `clsx` and `tailwind-merge`) for conditional class composition:

```typescript
import { cn } from '@/lib/utils/cn';

<button className={cn('px-4 py-2 rounded font-medium', isActive && 'bg-green-700 text-white', !isActive && 'bg-white text-gray-700 border border-gray-300')}>
```

### Component variants

For components with multiple visual variants (Button, Badge, Alert), define variants in the component file using a consistent pattern. Do not scatter variant logic across usage sites.

### Avoid

- Inline `style` attributes for values that can be expressed in Tailwind.
- Arbitrary values (`[color:#123456]`) except for brand-specific values that cannot be added to the config.
- Overly long class strings. Extract repeated patterns into component abstractions.

---

## 7. Design System

### Design intent

PADP Digital must look and feel like a **professional institutional agricultural management platform**. The design language draws from government institutional tools and agricultural sector applications. It is functional, clear and trustworthy.

It must **not** resemble:
- A generic SaaS startup dashboard (excessive gradients, glassmorphism, oversized rounded corners, neon accent colours).
- A generic AI-generated application mockup.
- A consumer mobile app.

### Design principles

1. **Clarity first.** Every element exists to serve the user's operational task. No decorative elements without function.
2. **Appropriate density.** Dashboards and data tables are information-dense. Forms and detail pages have more breathing room.
3. **Consistent hierarchy.** Page titles, section headings, labels, data values and secondary information have distinct visual weight.
4. **Restrained use of colour.** Colour communicates status and importance. It does not decorate.
5. **Agricultural context.** The platform serves farming operations. Imagery, icons and language should be appropriate to that context.
6. **Government institutional tone.** The platform serves an agricultural development institution. The visual tone is professional and reliable, not playful or flashy.

### Component standards

**Buttons**
- Primary action: filled, `bg-green-800 text-white hover:bg-green-900`.
- Secondary action: outlined, `border border-green-800 text-green-800 hover:bg-green-50`.
- Destructive action: `bg-red-700 text-white hover:bg-red-800`.
- Ghost / subtle: `text-gray-600 hover:bg-gray-100`.
- Sizes: `sm` (compact tables), `md` (default forms), `lg` (primary CTAs).
- All buttons include a loading state with a spinner.
- Disabled buttons are visually distinct and not interactive.

**Tables**
- Use clean, bordered tables with alternating row backgrounds (`bg-white` / `bg-gray-50`).
- Column headers are bold, left-aligned, with a subtle bottom border.
- Sortable columns are indicated with an icon.
- Action columns are right-aligned.
- Tables on mobile scroll horizontally rather than reflow awkwardly.
- Empty table state has a clear message and an action where appropriate.

**Forms**
- Label above input, always visible. Never placeholder-only labels.
- Input borders: `border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-700`.
- Error state: red border, error message below the field.
- Required fields are marked with an asterisk and a legend.
- Form sections are grouped with clear headings.
- Submit buttons are disabled while the request is pending.

**Status badges**
- `PENDING`: yellow/amber background, dark amber text.
- `APPROVED` / `VERIFIED` / `ACTIVE`: green background, dark green text.
- `REJECTED` / `SUSPENDED` / `CANCELLED`: red background, dark red text.
- `IN_PROGRESS` / `ALLOCATED`: blue background, dark blue text.
- `DRAFT` / `CLOSED`: gray background, dark gray text.

**Cards**
- Used for metric summaries on dashboards and profile highlights.
- Clean white background, subtle shadow, no excessive rounding.
- Metric cards show a label, a primary number and an optional trend indicator.

**Modals**
- Used for confirmations and short forms that do not warrant a full page.
- Overlay is a semi-transparent dark background.
- Modal has a header, content area and action buttons.
- Closing a modal does not submit partial data.

---

## 8. Colour and Typography Standards

### Colour palette

```typescript
// tailwind.config.ts — extend colours
colors: {
  // Primary — PADP institutional green
  'padp-green': {
    50:  '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',  // Primary button, active states
    900: '#14532d',  // Hover on primary
    950: '#052e16',  // Dark headings, logo
  },
  // Neutral — warm grey
  'padp-neutral': {
    50:  '#fafaf9',
    100: '#f5f5f4',
    200: '#e7e5e4',
    300: '#d6d3d1',
    400: '#a8a29e',
    500: '#78716c',
    600: '#57534e',
    700: '#44403c',
    800: '#292524',
    900: '#1c1917',
  },
  // Semantic
  'status-success': '#166534',
  'status-warning': '#92400e',
  'status-error':   '#991b1b',
  'status-info':    '#1e40af',
}
```

**Usage rules:**
- `padp-green-800` / `padp-green-900` — primary interactive elements, active navigation, key headings.
- `padp-neutral-800` / `padp-neutral-900` — body text, table content.
- `padp-neutral-100` / `padp-neutral-50` — page backgrounds, sidebar background.
- `padp-neutral-200` / `padp-neutral-300` — borders, dividers.
- White (`#ffffff`) — card backgrounds, form inputs.
- Do not use decorative colours (purples, pinks, oranges) except for specific data visualisation series where multiple distinct colours are needed.

### Typography

**Font family:** Inter (Google Fonts or locally hosted). Fallback: `system-ui, sans-serif`.

```css
/* globals.css */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

body {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 14px;    /* Base for dashboard/data interfaces */
  line-height: 1.5;
  color: theme('colors.padp-neutral.900');
}
```

**Type scale:**

| Element | Size | Weight | Usage |
|---|---|---|---|
| Page title (h1) | 24px / 1.5rem | 700 | Main page heading |
| Section heading (h2) | 20px / 1.25rem | 600 | Card/panel headings |
| Sub-heading (h3) | 16px / 1rem | 600 | Form section headings, table group headings |
| Body text | 14px / 0.875rem | 400 | General content, table rows |
| Label | 13px / 0.8125rem | 500 | Form labels, column headers |
| Small / meta | 12px / 0.75rem | 400 | Helper text, timestamps, secondary details |
| Data figure | 28px / 1.75rem | 700 | Dashboard metric numbers |

---

## 9. Responsive Design

### Approach

The platform serves both desktop users (office-based staff) and mobile users (field officers). Design for mobile first, then enhance for desktop.

### Breakpoints

Use Tailwind's default breakpoints:
- `sm`: 640px — small tablets, large phones
- `md`: 768px — tablets
- `lg`: 1024px — laptops
- `xl`: 1280px — desktop
- `2xl`: 1536px — large desktop

### Layout patterns

- **Mobile:** single column, full-width content, collapsed sidebar navigation in a drawer.
- **Tablet (md):** two-column forms, condensed sidebar.
- **Desktop (lg+):** full sidebar navigation visible, multi-column layouts for dashboards and reports.

### Mobile-critical interfaces

These interfaces must be fully functional on mobile:
- Farmer registration form.
- Extension visit recording form.
- Input collection recording.
- Farmer profile view.
- Application status check.
- Notification centre.

Tables on mobile: horizontal scroll is acceptable. Avoid collapsing tables into cards unless the design genuinely improves comprehension on small screens.

---

## 10. Accessibility

### Standards

Target WCAG 2.1 AA compliance.

### Requirements

- All images have descriptive `alt` attributes. Decorative images use `alt=""`.
- All interactive elements (buttons, links, inputs) are keyboard-accessible.
- Focus rings are visible. Never use `outline: none` without providing an equivalent visible focus indicator.
- Form inputs are associated with their labels via `htmlFor` / `id` pairs. Never use placeholder text as the only label.
- Error messages are associated with their inputs using `aria-describedby`.
- Colour contrast meets WCAG AA ratios: 4.5:1 for normal text, 3:1 for large text.
- Status badges and state indicators use both colour and text (not colour alone).
- Tables use `<th>` with appropriate `scope` attributes.
- Modals trap focus while open. Focus returns to the trigger element when closed.
- Dynamic content updates (new notifications, form submission results) are announced to screen readers using `aria-live` regions.
- Language attribute is set: `<html lang="en">`. When multilingual content is active, update the `lang` attribute accordingly.

---

## 11. Public Homepage

### Purpose

The public homepage introduces PADP Digital to visitors — farmers, officers and institutional partners — who are not yet authenticated.

### Content requirements

- Clear headline stating the platform's purpose in the context of agricultural development in Plateau State.
- Brief description of the platform's core capabilities (farmer registry, extension services, input management, information centre).
- Call to action for staff (sign in) and information for farmers (what the platform offers and how to access it through an officer or registration point).
- Link to announcements and the agricultural information centre.
- Link to contact information or institutional details.
- Footer with links to Privacy Policy, Cookie Policy and Terms of Use.
- Cookie consent banner.

### Design requirements

- Use a high-quality, real agricultural photograph for the hero section. The image must be relevant to Plateau State farming contexts where possible.
- Do not use stock illustrations or generic "technology" imagery.
- Keep the hero section clean: headline, subheadline and two clear action buttons.
- The navigation bar contains the PADP Digital logo/wordmark, main navigation links and a "Sign In" button.

### Technical requirements

- Statically generated (SSG).
- Fast initial load: optimise hero image with Next.js `<Image>` component.
- No authentication required.

---

## 12. About Page

### Content requirements

- Background on PADP and the platform's institutional context.
- Clear statement that PADP Digital is a prototype/MVP platform. Do not misrepresent it as an officially adopted government system.
- Description of the platform's objectives as derived from the research report.
- Statement that the platform does not replace PADP's official HR, finance, procurement or government identity systems.
- Contact information or point of contact for queries about the platform.
- Reference to the research document context (without making claims about official PADP policy).

---

## 13. Announcements Page

### Purpose

Displays official PADP announcements and programme notices to public visitors and authenticated users.

### Features

- Paginated list of published announcements.
- Each announcement has: title, publication date, category, summary, and a "Read more" link to the full announcement.
- Full announcement detail page with announcement body, author (role, not personal name unless PADP confirms this is appropriate), publication date and related programme link.
- Filtering by category, date range.
- Search within announcements.

### Content rules

- Only published announcements from the backend are displayed.
- Announcement content is served from the backend API.
- No hardcoded announcement content in the frontend.

---

## 14. Agricultural Information Centre

### Purpose

Provides farmers and the public with access to published agricultural advisories, crop guidance, pest management information and other technical content authored by PADP extension officers and subject matter specialists.

### Features

- Categorised list of published advisories.
- Advisory detail page with full content, author's role, publication date and topic tags.
- Filter by topic (crop type, input type, season, region).
- Search within advisories.
- Multilingual toggle: authenticated users can request AI translation of advisory content via the backend Gemini integration. Translated content is clearly labelled as an AI translation.

### Content rules

- Only published advisories are shown here. DRAFT and ARCHIVED advisories are not visible.
- Official PADP agricultural guidance must come from advisory records authored by authorised staff, not from AI generation.

---

## 15. Authentication Pages

### Sign-in page (`/login`)

- Clean, institutional design.
- PADP Digital logo and brief platform name.
- Single "Sign in with Google" button.
- Brief explanation that access is for authorised PADP staff and registered platform users.
- Links to Privacy Policy and Terms of Use.
- No username/password form in MVP (Google OAuth only).

### Sign-in flow

1. User clicks "Sign in with Google".
2. Browser is redirected to the backend Google OAuth initiation endpoint.
3. Backend redirects to Google's consent screen.
4. Google redirects back to the backend callback.
5. Backend sets session cookie and redirects the browser to the appropriate dashboard.
6. The frontend never handles OAuth tokens directly.

### Post-login routing

After authentication, the backend redirects to a dashboard entry point. The frontend reads the user's role from the session context and routes to the appropriate dashboard view.

### Logout

Clicking "Sign out" calls the backend logout endpoint, which revokes the session. The backend then redirects to the homepage or login page. The frontend clears any client-side state.

### Error states

- "Access denied" page for deactivated accounts.
- "Sign-in failed" page for OAuth errors with a clear message and a retry action.

---

## 16. Google OAuth Integration

The frontend does not implement any OAuth logic directly. Its responsibilities are:

- Rendering the "Sign in with Google" button that links to the backend OAuth initiation URL.
- Receiving the post-authentication redirect from the backend and reading the resulting session state.
- Handling error redirects from the backend OAuth callback (e.g., user denied access, OAuth error).

Do not use `@react-oauth/google` or any frontend OAuth library. The backend manages the entire OAuth flow.

---

## 17. Secure Session Handling

### Session cookie

The session cookie is set by the backend as HTTP-only. The frontend cannot read it directly with JavaScript.

### Session context

After authentication, the frontend fetches the current user's profile from the backend session endpoint:

```typescript
// GET /api/v1/auth/me → returns { id, name, email, role, profilePhotoUrl }
```

This data is stored in a React Context (`UserContext`) and made available to all authenticated components. It is re-fetched on application load.

### Session expiry handling

If any API request returns `401 Unauthorized`, the frontend redirects the user to the login page. The session has expired or been revoked.

### Security rules

- Never store user role or authentication state in `localStorage` or `sessionStorage`.
- Never trust role data from a cookie that can be read by JavaScript.
- Use the authenticated user's role from the server-fetched profile only.
- All role-based UI decisions (hide/show menu items, enable/disable actions) are for usability only. The backend enforces the actual permissions on every request.

---

## 18. Role-Specific Dashboards

### Routing by role

The dashboard landing page reads the authenticated user's role and renders the appropriate dashboard view or redirects to it.

| Role | Dashboard view |
|---|---|
| `ADMIN` | Full administrative overview: users, system health, all modules |
| `PROGRAMME_MANAGER` | Institution-wide: farmer counts, extension summary, input distribution summary, programme status |
| `DEPARTMENT_HEAD` | Department-scoped activity and records |
| `ZONAL_PROGRAMME_MANAGER` | Zone-scoped: officer activity, farmer coverage, applications, input status |
| `ZEO` | Zonal extension activity |
| `ZPO` | Zonal programme activity |
| `AEO`, `BEA`, `VEA` | Assigned farmers, upcoming visits, pending follow-ups |
| `INPUT_OFFICER` | Inventory status, pending applications, recent allocations |
| `REGISTRATION_OFFICER` | Pending farmer verifications, recent registrations |
| `MONITORING_OFFICER` | Reports and read-only data within assigned scope |
| `CUSTOMER_CARE` | Open support tickets, recent activity |
| `FARMER` | Own profile summary, own application status, published information |

### Dashboard design requirements

- Dashboard metrics are numbers derived from API data. Never hardcode statistics.
- Each metric card shows a label, a value and a link to the underlying record list.
- Include a "last updated" timestamp.
- Include a date filter for period-based metrics.
- Charts show trends where data supports it. Use simple bar or line charts; not complex 3D or animated visualisations.
- Use `recharts` or a similarly lightweight charting library for data visualisation.

### Farmer dashboard

The farmer-facing view is distinct from officer dashboards. It shows:
- Own profile (name, farmer code, verification status).
- Own farm summary.
- Own active applications and their current status.
- Recent published advisories and announcements.
- Access to the agricultural information centre.
- Link to submit a support query.

---

## 19. Administration Interfaces

**Access:** `ADMIN` role only (some views available to `PROGRAMME_MANAGER`).

### User management

- Paginated list of all users with role, status and last login.
- User detail view with account history.
- Activate and deactivate user accounts with confirmation modal.
- Role assignment.
- View and revoke active sessions for a user.

### System configuration

- Manage platform-wide settings (announcement publication approval settings, etc.).
- View audit logs (read-only).

---

## 20. Department Management

**Access:** `ADMIN`, `PROGRAMME_MANAGER`.

### Features

- List of departments with head officer, status and member count.
- Create and edit department records.
- Assign a department head.
- View staff assigned to each department.

### Design

- Table view with sortable columns.
- Department form: name, code, description, head officer (select from active staff list).
- Deactivating a department requires confirmation. Existing staff assignments are retained but flagged.

---

## 21. Staff Management

**Access:** `ADMIN`, `PROGRAMME_MANAGER`, `ZONAL_PROGRAMME_MANAGER` (within scope).

### Features

- Paginated list of staff members with role, assignment and status.
- Staff detail view: profile, role history, current assignment, extension activity summary.
- Create and edit staff assignments (zone, block, cell, department).
- Assignment history is visible and read-only.
- Profile photo management (upload via backend).

---

## 22. Geographical Management

**Access:** `ADMIN`, `PROGRAMME_MANAGER`.

### Features

- Hierarchical view of zones → blocks → cells → villages.
- Create, edit and deactivate zones, blocks, cells and villages.
- Validation: a cell must be in a valid block; a block must be in a valid zone. The UI enforces this with cascading dropdowns.
- Staff assignments linked to each geographical unit.
- Farmer counts per zone, block and cell.

### Design

- Use a tree/hierarchy view or tabbed navigation between levels.
- Each level shows: name, code, parent, assigned officers, farmer count, status.
- Creating a block requires selecting a zone first. Creating a cell requires selecting a zone and block first.

---

## 23. Farmer Registration and Management

### Registration form

**Access:** `REGISTRATION_OFFICER`, `ADMIN`, `BEA`, `VEA` (within scope).

The farmer registration form is a critical interface. It must be usable on mobile devices by field officers in areas with limited connectivity.

**Form fields:**

Section 1 — Personal information:
- First name, Last name, Other name (optional)
- Gender (select)
- Date of birth (optional)
- Phone number (required)
- Alternative phone (optional)
- Email address (optional)
- National ID number (optional)

Section 2 — Location:
- Zone (select — from approved list)
- Block (select — cascading from zone)
- Cell (select — cascading from block)
- Village (optional — cascading from cell)
- Farmer group (optional — from active groups in selected cell)

Section 3 — Farm information:
- Farm size (hectares)
- Land ownership (select)
- Primary crop (select from approved crop list)
- Other crops (multi-select)
- Irrigated (yes/no)

Section 4 — Profile photo (optional upload).

**Duplicate warning:** If the backend detects a potential duplicate, display a warning with the matching records before allowing the officer to proceed.

**Offline consideration (MVP):** If network is unavailable, display a clear error and allow the officer to save a draft locally (browser `localStorage` only as a temporary holding pattern — the draft must be submitted and confirmed when connectivity returns). This is a best-effort MVP approach; full offline sync is a future phase.

### Farmer list and search

- Paginated, sortable table of farmers.
- Filters: zone, block, cell, verification status, crop, farmer group.
- Search: farmer name, farmer code, phone number.
- Columns: Farmer Code, Full Name, Phone, Zone, Cell, Primary Crop, Status, Registered On, Actions.
- Row actions: view profile, edit, verify/reject.

### Farmer profile detail

- Full profile information.
- Farm records.
- Group membership.
- Application history.
- Extension visit history.
- Verification history.
- Profile photo.

### Farmer verification

- Verification officer sees all PENDING farmers.
- Clicking a farmer opens a review panel.
- Officer can approve (VERIFIED) or reject (REJECTED) with a mandatory rejection reason.
- Approved/rejected status is reflected immediately in the list after the action.

---

## 24. Extension Service Interfaces

### Extension visit recording

**Access:** `VEA`, `BEA`, `AEO`, `ZEO`.

- Select farmer from assigned scope (dropdown or search).
- Visit date (date picker, default to today).
- Visit type (select: Scheduled, Unscheduled, Follow-up).
- Purpose notes (text area).
- Observations (text area).
- Recommendations (repeatable field — add multiple recommendations).
- Follow-up required (checkbox — if yes, show follow-up due date and assignee).
- Optional GPS capture (browser geolocation API).

### Visit history

- Paginated table of visits.
- Filters: date range, officer, farmer, cell.
- Visit detail page: all recorded information, recommendations list, follow-up status.

### Follow-up management

- Paginated list of follow-ups with status and due dates.
- Overdue follow-ups are visually highlighted.
- Officer can mark a follow-up as complete with notes.

### Advisory management

**Access:** `SMS`, `AEO`, `ADMIN`, `DEPARTMENT_HEAD`.

- List of advisories with status (Draft, Published, Archived).
- Advisory editor: title, topic, content (rich text or structured text), target zones, target crop.
- Publish and archive actions with confirmation.
- Published advisories appear in the Agricultural Information Centre.

### Farmer queries

- Assigned officer sees their open queries.
- Query detail: farmer, query text, submission date, channel, current status.
- Officer can add a response and update the status.
- Resolved queries are retained in the history.

---

## 25. Agricultural Input Management

### Input catalogue

**Access:** `ADMIN`, `INPUT_OFFICER`.

- List of agricultural inputs with category, unit and photo.
- Create and edit input records.
- Photo upload via backend.
- Activate and deactivate inputs.

### Store management

**Access:** `ADMIN`, `INPUT_OFFICER`.

- List of stores with zone, manager and active status.
- Create and edit stores.
- View current stock balance per input in each store (calculated from the ledger).

### Stock receipt recording

**Access:** `INPUT_OFFICER`, `ADMIN`.

- Select store.
- Select input from catalogue.
- Enter quantity received and units.
- Record notes (supplier, delivery reference).
- Confirmation screen before submission.

### Input programmes

**Access:** `INPUT_OFFICER`, `ADMIN`.

- List of programmes with status, input, season and application window.
- Create programme: select input, store, season, total quantity, max per farmer, application dates.
- Publish programme (DRAFT → OPEN).
- Close programme (OPEN → CLOSED).
- View programme applications summary.

### Application management (officer view)

- Paginated table: application reference, farmer, programme, requested quantity, submission date, status.
- Filters: programme, status, zone, date range.
- Approve action: sets status to APPROVED, creates allocation record, reduces stock.
- Reject action: requires rejection reason, sets status to REJECTED.
- Bulk approve (optional, with confirmation) if capacity allows.

### Application view (farmer view)

- Own active and historical applications.
- Application status with explanation.
- Reference number for follow-up.

### Collection recording

**Access:** `INPUT_OFFICER`.

- Find approved allocation by application reference or farmer code.
- Confirm allocated quantity.
- Record actual collected quantity.
- Record collection point.
- Confirm submission.
- System shows "Collection already recorded" if the allocation has been collected.

### Inventory view

- Current stock balance per input per store (calculated from the transaction ledger).
- Recent stock movements table (receipts, allocations, collections, adjustments).
- Filter by input, store, transaction type, date range.

---

## 26. Programme Management

**Access:** `PROGRAMME_MANAGER`, `ZPO`, `ADMIN`.

### Features

- Programme list with type, status, zone scope and dates.
- Programme detail: description, beneficiary count, geographical scope.
- Create and edit programmes.
- Beneficiary management: enrol farmers individually or by farmer group.
- Beneficiary status tracking.
- Programme report view.

---

## 27. Reporting and Analytics

**Access:** Role-scoped. Each role sees reports within their geographical scope.

### Report pages

**Farmer report:**
- Filters: zone, block, cell, verification status, crop, date range, farmer group.
- Output: count table and list.
- CSV export button.

**Extension service report:**
- Filters: officer, zone, block, date range.
- Metrics: visit counts, follow-up completion rate, open queries.
- Chart: visits over time.

**Inventory report:**
- Filters: input, store, transaction type, date range, programme.
- Metrics: total receipts, allocations, collections, current balance.
- Chart: stock movements over time.

**Programme report:**
- Filters: programme, zone, status.
- Metrics: beneficiary count, enrolment by zone, participation status breakdown.

**Dashboard KPIs:**

| Metric | Calculation |
|---|---|
| Registered farmers | COUNT(active farmers in scope) |
| Verified profiles | COUNT(VERIFIED farmers) / COUNT(total) × 100 |
| Extension coverage | COUNT(farmers with ≥1 visit in period) |
| Follow-up completion | COUNT(COMPLETED follow-ups) / COUNT(due) × 100 |
| Applications processed | COUNT(applications not in PENDING) / COUNT(all) |
| Input fulfilment | SUM(collected quantity) / SUM(allocated quantity) × 100 |
| Inventory variance | Physical stock count vs. ledger balance (manual reconciliation) |

### Design requirements

- All numbers come from the API.
- Charts use `recharts` with a clean, minimal style consistent with the design system.
- Tables show the applied filters and the report period prominently.
- CSV export downloads a file named with the report type, scope and date range.
- Reports include a "Data is accurate as of [timestamp]" statement.

---

## 28. Notifications

### Notification centre

- Bell icon in the header with an unread count badge.
- Clicking the bell opens a dropdown or slide-over panel with recent notifications.
- Each notification shows: type icon, title, body, relative time (e.g., "2 hours ago").
- Clicking a notification marks it as read and navigates to the relevant record.
- "Mark all as read" action.
- Link to the full notification history page.

### Polling

For MVP, poll the notification count endpoint every 60 seconds for authenticated users. Display new notifications without a full page reload. Future phase: replace polling with Server-Sent Events or WebSockets.

### Notification types and icons

| Type | Icon | Colour |
|---|---|---|
| Application approved | Checkmark | Green |
| Application rejected | X mark | Red |
| Input allocated | Box | Blue |
| Follow-up due | Clock | Amber |
| Advisory published | Document | Green |
| Support ticket update | Speech bubble | Blue |
| Account notification | Shield | Gray |

---

## 29. Gemini Multilingual Interface

### Language selector

Authenticated users can select a preferred language from a list of supported languages. The preference is stored in the user's profile on the backend.

### Advisory translation

On advisory detail pages, a "Translate to [language]" button appears for authenticated users. Clicking it:
1. Sends a request to the backend translation endpoint.
2. Backend calls Gemini with the advisory content and the target language.
3. The translated content is returned and displayed below the original.
4. A clear label reads: "AI Translation — This is an automated translation. The original text is authoritative."

### UI requirements

- The original content is always visible. The translation supplements it; it does not replace it.
- Translation loading state must be clear (spinner with "Translating...").
- Translation errors display a user-friendly message ("Translation unavailable. Please try again.").
- Do not cache translations indefinitely in the browser. Re-request them when needed.

### Language support

The list of supported languages is configured on the backend. The frontend fetches this list from the API. Do not hardcode language lists in the frontend.

---

## 30. AI-Assisted Search

### Global search component

A search input is accessible from the authenticated application header.

**Behaviour:**
1. User types a natural-language query (e.g., "fertilizer applications in Mangu zone", "farmers with maize registered this year").
2. Frontend sends the query to the backend search endpoint.
3. Backend performs RBAC-scoped database search, optionally enhanced by Gemini.
4. Results are returned as categorised results: Farmers, Programmes, Inputs, Advisories, Officers.
5. Frontend renders results grouped by category with links to the relevant record.

### Design requirements

- Search results appear in a dropdown below the search input or on a dedicated results page.
- Each result shows the entity type, name and a brief summary.
- Results respect the same access controls as direct navigation. If the user cannot access a record via navigation, it must not appear in search results.
- Empty state: "No results found for '[query]'. Try refining your search."
- Error state: "Search is unavailable. Please try again."
- Maximum 10 results per category in the dropdown. "View all results" links to the full results page.

---

## 31. Customer Care Interfaces

### Farmer: submit a support query

- Simple form: subject, description, category.
- Ticket reference generated by the backend.
- Farmer can view their ticket status and officer responses.

### Officer: ticket management

**Access:** `CUSTOMER_CARE`, `ADMIN`.

- Paginated list of all tickets with status, priority, assignee and last updated.
- Filters: status, priority, assignee, date range.
- Ticket detail view: full description, farmer details (if linked), response history.
- Add response: text area, internal note toggle.
- Assign/reassign ticket.
- Escalate ticket with reason.
- Resolve and close ticket with resolution summary.

### Design requirements

- Ticket status is always prominently displayed.
- Internal notes are visually distinct from farmer-visible responses (e.g., subtle yellow background, "Internal note" label).
- Timeline of responses in chronological order.

---

## 32. USSD Administration Interfaces

**USSD is a P2 (future phase) feature.** The following describes the administrative interface for managing USSD-submitted content.

### USSD-submitted registration review

- List of farmer registration requests submitted via USSD.
- These are displayed alongside other PENDING farmer registrations.
- They are flagged as "USSD-submitted" for officer awareness.
- Review and verification process is the same as for direct registrations.

### USSD menu configuration (future)

- Interface for authorised administrators to view and update USSD menu text.
- USSD menu content must stay within character limits.
- Changes require confirmation before deployment to the USSD gateway.

---

## 33. Email Notification Preferences

**Future phase (P1 / P2).** For MVP, all triggered email notifications are sent without user preference management.

Future phase features:
- User settings page section: "Email notification preferences".
- Toggles for each notification category.
- In-app notifications cannot be disabled.
- Changes are saved to the user's profile on the backend.
- Unsubscribe links in emails redirect to the preferences page.

---

## 34. API Integration

### Base client

```typescript
// lib/api/client.ts
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: 'include',   // Send HTTP-only cookies with every request
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (response.status === 401) {
    // Session expired — redirect to login
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  const data = await response.json();

  if (!response.ok) {
    throw new ApiError(data.error.message, response.status, data.error.code);
  }

  return data.data as T;
}
```

### Rules

- All API calls use `credentials: 'include'` to send the session cookie.
- Never store or manually attach authentication tokens. The cookie is automatic.
- All API calls go through the base client.
- Module-specific API functions live in `lib/api/<module>.ts`.
- API request functions are typed with the expected response type.
- Handle `401` globally (redirect to login). Handle `403` with a "You do not have permission" message. Handle `500` with a generic error message.

### Environment variables

```bash
NEXT_PUBLIC_API_URL=https://api.padp.example.com
```

The backend API URL is set via an environment variable. Never hardcode the URL.

---

## 35. Form Validation and Error Handling

### Client-side validation

Use React Hook Form with Zod for client-side form validation. This provides:
- Type-safe form schemas.
- Validation on submit (and optionally on blur).
- Structured error messages per field.

Client-side validation is for user experience only. The backend always validates independently. Never rely on frontend validation as a security measure.

### Error display pattern

- Field-level errors appear below the input in red.
- Form-level errors (e.g., "Duplicate farmer detected") appear in a banner at the top of the form.
- Submission errors are shown in an alert component above the submit button.
- Never clear form data on a submission error. The user should be able to correct and resubmit.

### API error display

Map API error codes to user-friendly messages:

| API error code | Display message |
|---|---|
| `VALIDATION_ERROR` | Show field-specific error messages from `details` array |
| `CONFLICT` | "This record already exists. Please check for duplicates." |
| `INSUFFICIENT_STOCK` | "There is not enough stock available to complete this allocation." |
| `NOT_FOUND` | "The requested record was not found." |
| `FORBIDDEN` | "You do not have permission to perform this action." |
| `INTERNAL_ERROR` | "An unexpected error occurred. Please try again." |

---

## 36. Loading and Empty States

### Loading states

Every data-fetching component must have a loading state:
- **Skeleton loaders** for page-level content (table rows, dashboard cards).
- **Inline spinner** for button actions (submit, approve, reject).
- **Full-page spinner** only for initial page load; never for subsequent actions.

Skeleton loaders should match the approximate layout of the content they are replacing.

### Empty states

Every list and table must handle the empty case:
- Clear icon (appropriate to the content type).
- Concise message: "No farmers registered in this cell yet."
- Action button where appropriate: "Register the first farmer".

### Error states

- If a data fetch fails, show a clear error message with a "Try again" button.
- Never show a blank page or an unhandled JavaScript error to the user.
- Form submission errors are shown without clearing the form.

---

## 37. Data Management and Fetching

### Server Components (default for data pages)

Use Next.js Server Components for pages that display data fetched from the API. Fetch data server-side in the component:

```typescript
// app/(dashboard)/farmers/page.tsx
export default async function FarmersPage({ searchParams }: PageProps) {
  const farmers = await getFarmers({ page: searchParams.page, zoneId: searchParams.zoneId });
  return <FarmerTable farmers={farmers} />;
}
```

### Client Components (for interactive features)

Use `'use client'` for components that require:
- User input state.
- Real-time updates (notification polling).
- Browser APIs (geolocation, file upload).

### Data fetching hooks

For Client Components that need to fetch data, use custom hooks in `lib/hooks/`:

```typescript
// lib/hooks/useFarmers.ts
export function useFarmers(filters: FarmerFilters) {
  const [data, setData] = useState<FarmerListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // ... fetch logic
}
```

### Pagination

Use query parameter-based pagination. The URL reflects the current page and filters (e.g., `/farmers?page=2&zoneId=...`). This enables:
- Shareable filtered URLs.
- Browser back/forward navigation.
- Server-side data fetching on initial load.

### Mutation patterns

After a mutation (create, update, delete), refresh the relevant data:
- For Server Component pages: use `router.refresh()` to re-fetch server data.
- For Client Component state: re-fetch the affected data from the API.

---

## 38. Performance Optimisation

### Images

- Use Next.js `<Image>` component for all images. Never use a plain `<img>` tag for content images.
- Cloudinary image URLs are transformed server-side by the backend before returning to the frontend. Use `width`, `height` and `quality` parameters.
- Specify `width` and `height` on all `<Image>` components to prevent layout shift.
- Use `priority` on above-the-fold images (hero image, logo).

### Code splitting

- Next.js App Router handles route-level code splitting automatically.
- Use dynamic imports (`next/dynamic`) for heavy components not needed on initial render (e.g., the full chart library, the rich text editor).

### Bundle size

- Avoid importing entire libraries when only a function is needed (e.g., import specific Lodash functions if used).
- Regularly audit the bundle with `@next/bundle-analyzer`.

### Font optimisation

- Use `next/font` to load Inter with `display: 'swap'` and self-hosted font files or Google Fonts optimisation.

### Table and list performance

- Paginate all lists. Never fetch all records.
- Use `React.memo` on expensive list items if re-renders become a problem.

---

## 39. Security Requirements

### Authentication enforcement

- Every page under `(dashboard)/` is protected by the layout server component, which validates the session with the backend before rendering.
- If the session is invalid or absent, redirect to `/login`.

### No sensitive data in client storage

- Never store session tokens, role data or personal information in `localStorage`, `sessionStorage` or non-HTTP-only cookies.
- The session cookie is HTTP-only and inaccessible to JavaScript.

### XSS prevention

- Never use `dangerouslySetInnerHTML` with user-supplied content.
- All content from the API is treated as plain text and escaped by React's default rendering. Only authorised editorial content (advisory body) may use a sanitised rendering approach.
- If rich text is ever rendered, sanitise with `DOMPurify` before rendering.

### CORS

- The frontend domain is registered as an allowed origin on the backend.
- Do not use wildcard CORS (`*`) in production.

### Content Security Policy

- Implement a CSP header via the `next.config.ts` headers configuration.
- Restrict script sources to `'self'` and known trusted origins.

### Environment variables

```bash
NEXT_PUBLIC_API_URL=https://api.padp.example.com
# No secrets in NEXT_PUBLIC_ variables — these are exposed to the browser
```

Sensitive values must never be in `NEXT_PUBLIC_` environment variables.

---

## 40. Cookie Consent Interface

### Banner

A cookie consent banner appears at the bottom of the screen on first visit (before any non-essential cookies are set).

**Content:**
- Brief explanation of cookie use.
- Two clear options: "Accept all" and "Manage preferences".
- Link to the Cookie Policy.

**Behaviour:**
- If the user clicks "Accept all", consent is recorded and the banner is hidden.
- If the user clicks "Manage preferences", a modal shows categories of cookies (essential, analytics if applicable).
- Consent choice is stored in `localStorage` as it is not sensitive personal data, but is a UX preference.
- Essential authentication cookies (session) are set regardless of consent as they are strictly necessary.
- If no non-essential cookies are used (MVP), the banner can note that only essential cookies are in use.

### Consent management

- A "Cookie settings" link in the footer allows users to review and change their consent at any time.
- The consent modal clearly describes each cookie category.

---

## 41. Privacy Policy

### Page: `/privacy`

The Privacy Policy page must be accessible from the footer of every page and from the sign-in page.

**Content requirements:**

> **[REQUIRES LEGAL REVIEW AND INSTITUTIONAL APPROVAL BEFORE PRODUCTION DEPLOYMENT]**

The following sections should be present. Content must be drafted with PADP and appropriate legal guidance. The frontend renders the content; it does not author legal policy.

- What data is collected and why.
- Legal basis for data collection (refer to Nigeria Data Protection Act 2023 obligations; obtain institutional guidance).
- How data is used.
- Who has access to the data (PADP staff, roles described).
- How data is stored and secured.
- Data retention periods.
- User rights (access, correction, deletion requests as permitted).
- Contact information for data protection enquiries.
- Policy version and last updated date.

### Technical requirements

- Statically generated.
- Clearly dated.
- Versioned (track changes).
- Linked from footer, sign-in page and cookie consent banner.

---

## 42. Cookie Policy

### Page: `/cookies`

**Content requirements:**

> **[REQUIRES LEGAL REVIEW BEFORE PRODUCTION]**

- What cookies PADP Digital uses.
- Purpose of each cookie (session authentication, preferences, analytics if applicable).
- Duration of each cookie.
- How to manage or delete cookies.
- Contact for queries.

For MVP, only essential session cookies are used. The policy should reflect this accurately.

---

## 43. Terms of Use

### Page: `/terms`

**Content requirements:**

> **[REQUIRES LEGAL REVIEW AND INSTITUTIONAL APPROVAL BEFORE PRODUCTION DEPLOYMENT]**

- Purpose and scope of PADP Digital.
- Who may use the platform.
- User responsibilities.
- Prohibited uses.
- Data accuracy and institutional records (data entered by officers is used for official agricultural operations).
- Disclaimer: PADP Digital is a prototype platform. It does not replace official PADP policies, HR, finance or procurement systems.
- Intellectual property.
- Limitation of liability.
- Governing law (Nigeria; Plateau State as applicable).
- Contact information.

---

## 44. Frontend Testing

### Testing stack

| Tool | Purpose |
|---|---|
| Jest | Unit and component test runner |
| React Testing Library | Component testing |
| Playwright or Cypress | End-to-end tests |
| `@testing-library/jest-dom` | DOM assertion matchers |

### Test organisation

```
frontend/
├── __tests__/
│   ├── components/
│   │   ├── FarmerTable.test.tsx
│   │   ├── ApplicationStatusBadge.test.tsx
│   │   └── ...
│   ├── hooks/
│   │   └── useFarmers.test.ts
│   └── utils/
│       └── formatDate.test.ts
└── e2e/
    ├── auth.spec.ts
    ├── farmer-registration.spec.ts
    ├── input-application.spec.ts
    └── dashboard.spec.ts
```

### Unit tests

- Test all utility functions in `lib/utils/`.
- Test all custom hooks with mock API responses.
- Test form validation logic.
- Test complex UI components (tables, forms with conditional fields).

### Integration / component tests

- Test full form submission flows with mocked API calls.
- Test that protected routes redirect unauthenticated users to login.
- Test that role-restricted UI elements are shown/hidden correctly based on mock user roles.
- Test empty states and error states for data-fetching components.

### End-to-end tests

Critical workflows to cover with E2E tests:

1. User signs in with Google OAuth (use a mock OAuth flow in test environment).
2. Admin creates a zone, block and cell.
3. Registration officer registers a new farmer.
4. Officer verifies a pending farmer.
5. Input officer records a stock receipt.
6. Farmer applies for an input programme.
7. Input officer approves the application.
8. Input officer records collection.
9. Dashboard updates to reflect the new data.
10. User logs out and is redirected to the homepage.

### Acceptance tests

These E2E scenarios must pass before any release:

1. Unauthenticated access to any dashboard page redirects to login.
2. A farmer cannot navigate to any officer route.
3. All form required fields show errors when submitted empty.
4. A duplicate farmer warning appears when registration data matches an existing record.
5. The application approval confirmation screen shows the correct farmer and quantity.
6. The collection page shows "Already collected" when collection has been recorded.
7. Dashboard metrics update after a new farmer registration and after an application is processed.

---

## 45. MVP Acceptance Criteria

### Authentication

- [ ] Sign in with Google redirects to the backend OAuth flow. No OAuth handling in the frontend.
- [ ] After sign-in, the user is redirected to their role-appropriate dashboard.
- [ ] An unauthenticated user who visits a dashboard page is redirected to `/login`.
- [ ] Signing out redirects to the homepage and clears the session.
- [ ] A deactivated account sees an "Access denied" message, not a blank page or unhandled error.

### Public pages

- [ ] Homepage, About, Announcements, Information Centre are publicly accessible without authentication.
- [ ] Privacy Policy, Cookie Policy and Terms of Use pages are accessible.
- [ ] Cookie consent banner appears on first visit.

### Farmer management

- [ ] Farmer registration form validates required fields client-side and displays server-side errors.
- [ ] A duplicate warning is shown when the backend detects a potential duplicate.
- [ ] After successful registration, the new farmer appears in the farmer list.
- [ ] Farmer search and filters work correctly.
- [ ] Farmer profile detail shows complete information.
- [ ] Verification officer can approve or reject a pending farmer.

### Input management

- [ ] Available input programmes are listed.
- [ ] A farmer (or officer on their behalf) can submit an application.
- [ ] Application status is visible to the farmer.
- [ ] An input officer can approve or reject an application.
- [ ] Collection recording form blocks a second collection attempt for the same allocation.
- [ ] Inventory balance reflects the recorded transactions.

### Dashboards

- [ ] Dashboard metrics come from the API. No hardcoded numbers.
- [ ] A ZPM's dashboard shows only their zone's data.
- [ ] Dashboard metric cards link to the relevant record list.

### Notifications

- [ ] The notification bell shows the unread count.
- [ ] Clicking a notification marks it as read and navigates to the related record.

### Reports

- [ ] Filtered farmer report generates correctly.
- [ ] CSV export downloads a file.
- [ ] Reports show applied filters and the report period.

---

## 46. Phase-by-Phase Development Roadmap

Backend development must precede frontend development for each module. The frontend is built against a working backend API.

---

### Phase F1 — Foundation and Public Pages (P0)

**Objective:** Establish the Next.js project, design system, public pages and authentication flow.

**Scope:**
- Next.js App Router project initialisation with TypeScript.
- Tailwind CSS configuration and design tokens.
- Base component library: Button, Input, Select, Table, Badge, Card, Modal, Alert, Spinner, EmptyState.
- Public layout: navigation bar, footer with legal links.
- Homepage.
- About page.
- Login page with Google OAuth sign-in button.
- Logout flow.
- Session-based authentication gate for the dashboard layout.
- Redirect to role-appropriate dashboard on login.
- Cookie consent banner.
- Privacy Policy, Cookie Policy, Terms of Use pages (placeholder content — full content requires legal review).

**Dependencies:** Phase B1 (backend foundation and auth) must be complete.

**Testing requirements:** Authentication gate tests, public page rendering tests, cookie consent behaviour.

---

### Phase F2 — Organisational Structure and Geography (P0)

**Objective:** Admin interfaces for departments, zones, blocks, cells and staff.

**Scope:**
- Department management pages.
- Geographical management pages (zones, blocks, cells, villages) with cascading selects.
- Staff list and staff assignment management.
- User management (admin only).

**Dependencies:** Phase B1.

---

### Phase F3 — Farmer Registration and Management (P0)

**Objective:** Full farmer registration, search, verification and profile interfaces.

**Scope:**
- Farmer registration form (multi-section, with cascading geography).
- Duplicate warning display.
- Farmer list with search and filters.
- Farmer profile detail page.
- Verification officer review interface.

**Dependencies:** Phase B2.

---

### Phase F4 — Extension Services (P0)

**Objective:** Extension visit recording, follow-up management, advisories and farmer queries.

**Scope:**
- Extension visit form.
- Visit list and detail pages.
- Follow-up management.
- Advisory list, detail and editor pages.
- Farmer query list and response interface.

**Dependencies:** Phase B3.

---

### Phase F5 — Agricultural Input Management (P0)

**Objective:** Full input distribution workflow from stock receipt to collection.

**Scope:**
- Input catalogue management.
- Store management.
- Stock receipt form.
- Input programme management.
- Application submission (farmer and officer views).
- Application approval/rejection interface.
- Collection recording form.
- Inventory view with stock balance.

**Dependencies:** Phase B4.

---

### Phase F6 — Notifications (P0)

**Objective:** In-app notification centre.

**Scope:**
- Notification bell with unread count.
- Notification dropdown and history page.
- Notification polling.

**Dependencies:** Phase B5.

---

### Phase F7 — Dashboards and Reports (P0 / P1)

**Objective:** Role-scoped dashboards with API-sourced metrics and filtered report pages.

**Scope:**
- Role-specific dashboard views with metric cards.
- Charts for key metrics.
- Farmer, extension, inventory and programme report pages.
- Filters and CSV export.

**Dependencies:** Phase B7.

---

### Phase F8 — Announcements and Information Centre (P1)

**Objective:** Public announcements and agricultural information centre.

**Scope:**
- Announcements list and detail pages.
- Agricultural information centre with categorised advisories.
- Language toggle and Gemini translation integration.

**Dependencies:** Phase B3 (advisories), Phase B8 (multilingual).

---

### Phase F9 — Programme Management (P1)

**Objective:** Programme creation, beneficiary management and programme reporting.

**Scope:**
- Programme list, creation and detail pages.
- Beneficiary management interface.

**Dependencies:** Phase B6.

---

### Phase F10 — Customer Care (P1)

**Objective:** Farmer support ticket submission and officer case management.

**Scope:**
- Farmer: submit ticket form, ticket status view.
- Officer: ticket list, detail, response, escalation and resolution.

**Dependencies:** Phase B9.

---

### Phase F11 — AI Search (P1 / P2)

**Objective:** Global natural language search with RBAC-scoped results.

**Scope:**
- Global search input in the application header.
- Search results page with categorised results.

**Dependencies:** Phase B8.

---

### Phase F12 — USSD Administration (P2 — future)

**Objective:** Administrative interface for USSD-submitted requests and menu management.

**Dependencies:** Phase B10 (USSD backend), USSD provider selected.

---

## 47. Permanent Development Rules

**Read and follow these rules before beginning any implementation phase.**

1. Read the relevant sections of this `skills.md` before implementing anything.
2. Inspect the existing project structure and implemented components before making changes. Understand what already exists.
3. Follow the architecture, design system and component conventions documented here.
4. Implement only the requested phase and the integration work it requires. Do not implement unrequested features or pages.
5. Do not rebuild working components or pages. If existing code is correct, leave it.
6. Do not create duplicate components, hooks or utility functions.
7. Preserve existing functionality. New code must not break existing tests or working pages.
8. All forms use client-side validation for user experience, but rely on backend validation as the security authority. Never trust client-side validation alone.
9. All API calls go through the base API client with `credentials: 'include'`. Never bypass the client.
10. All role-based UI decisions (hide/show menu items, disable buttons) are for usability only. The backend enforces the actual permissions.
11. Never store sensitive data in `localStorage`, `sessionStorage` or readable cookies.
12. Never use `dangerouslySetInnerHTML` with user-supplied content.
13. All pages must handle loading, error and empty states. No page should ever display a blank white screen or an unhandled JavaScript error.
14. All new images use Next.js `<Image>`. All Cloudinary URLs are served from the backend API.
15. Write tests for every implemented feature before marking the phase complete.
16. Run the full test suite and fix any failures introduced by the phase's changes before reporting completion.
17. Document every new environment variable in `.env.example`.
18. Explain how to test new functionality (steps, test accounts, expected outcomes).
19. Report any incomplete work honestly. Do not mark a feature complete if tests are failing or requirements are unmet.
20. **A feature is complete only after its implementation is verified by passing tests and manual review. The page compiling without errors is not sufficient.**

---

*Document version: 1.0 | Prepared: December 2026 | PADP Digital — Research synthesis and proposed engineering specification. Not an official PADP publication.*

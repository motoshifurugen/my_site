# Project Architecture Documentation

Comprehensive technical documentation for Furugen Island.

## Table of Contents

1. [Overview](#overview)
2. [Technology Stack](#technology-stack)
3. [Directory Structure](#directory-structure)
4. [Core Features](#core-features)
5. [Component System](#component-system)
6. [Data Flow](#data-flow)
7. [API Routes](#api-routes)
8. [State Management](#state-management)
9. [Internationalization](#internationalization)
10. [Theming](#theming)
11. [Build & Deployment](#build--deployment)

---

## Overview

Furugen Island is a personal portfolio and blog website built with modern web technologies. The project showcases:

- **Blog System**: MDX-powered posts with code highlighting, math rendering, and table of contents
- **Portfolio**: Skills timeline and work history
- **3D Game**: Crossy Road-style game built with Three.js
- **Tanka Collection**: Japanese poetry with database backend
- **Generative Art**: Interactive visualizations with p5.js

### Live Site

- **URL**: https://furugen-island.com/my_site
- **Hosting**: GitHub Pages (static export) for the site, Vercel for the API
- **Base Path**: `/my_site`

---

## Technology Stack

### Core Framework

| Technology | Version | Purpose                         |
| ---------- | ------- | ------------------------------- |
| Next.js    | 16.5.1  | React framework with App Router |
| React      | 19      | UI library                      |
| TypeScript | 5       | Type-safe JavaScript            |

### Styling

| Technology          | Purpose                     |
| ------------------- | --------------------------- |
| Tailwind CSS 3.4.19 | Utility-first CSS framework |
| PostCSS             | CSS processing              |
| CSS Modules         | Component-scoped styles     |

### Content & Blog

| Technology                         | Purpose                      |
| ---------------------------------- | ---------------------------- |
| next-mdx-remote                    | MDX rendering                |
| gray-matter                        | YAML frontmatter parsing     |
| remark-gfm                         | GitHub Flavored Markdown     |
| remark-math + rehype-katex         | LaTeX math support           |
| prismjs (server-side highlighting) | Syntax highlighting          |
| tocbot                             | Table of contents generation |

### 3D & Animation

| Technology                                       | Purpose            |
| ------------------------------------------------ | ------------------ |
| Three.js (@react-three/fiber, @react-three/drei) | 3D graphics        |
| GSAP                                             | Complex animations |
| Framer Motion                                    | React animations   |
| tsparticles                                      | Particle effects   |
| p5.js (@p5-wrapper/react)                        | Generative art     |

### State Management

| Technology    | Purpose               |
| ------------- | --------------------- |
| Zustand       | Game state management |
| React Context | i18n, theme state     |
| next-themes   | Dark mode management  |

### Backend & Data

| Technology                        | Purpose                  |
| --------------------------------- | ------------------------ |
| Supabase                          | Database for tanka poems |
| GitHub Issues API (@octokit/rest) | Like counter storage     |

### Development Tools

| Tool       | Purpose         |
| ---------- | --------------- |
| ESLint     | Code linting    |
| Prettier   | Code formatting |
| TypeScript | Type checking   |

---

## Directory Structure

```
my_site/
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── (pages)/              # Route group (no URL segment)
│   │   │   ├── _tanka/           # Tanka page (not routed: `_` prefix)
│   │   │   │   ├── page.tsx
│   │   │   │   └── tankaCache.ts
│   │   │   ├── blog/             # Blog listing
│   │   │   │   ├── page.tsx
│   │   │   │   └── [slug]/       # Dynamic blog post route
│   │   │   │       ├── page.tsx
│   │   │   │       └── page.server.tsx
│   │   │   ├── book/             # Book recommendations
│   │   │   ├── contact/          # Contact form
│   │   │   ├── e-room/           # Photo gallery
│   │   │   ├── game/             # 3D Crossy Road game
│   │   │   ├── hugmi/            # Sub-project pages
│   │   │   ├── profile/          # About page
│   │   │   ├── rpg/              # RPG-style page
│   │   │   ├── skills/           # Portfolio & skills
│   │   │   └── thankyou/         # Thank you page
│   │   ├── api/                  # API routes
│   │   │   ├── blog/             # Blog post retrieval
│   │   │   │   └── [slug]/route.tsx
│   │   │   ├── highscore/        # Game high scores
│   │   │   ├── likes/            # GitHub Issues like counter
│   │   │   ├── og-fetch/         # Open Graph scraping
│   │   │   ├── tags/             # Tag filtering
│   │   │   ├── tanka/            # Tanka CRUD (Supabase)
│   │   │   ├── tanka-likes/      # Tanka like system
│   │   │   └── utils/            # Shared helpers (MDX post loading, rate limit, IP, URL check)
│   │   ├── components/           # Atomic Design components
│   │   │   ├── atoms/            # Basic elements
│   │   │   ├── molecules/        # Combined components
│   │   │   ├── organisms/        # Complex sections
│   │   │   ├── templates/        # Page layouts
│   │   │   └── game/             # 3D game components
│   │   ├── hooks/                # Custom React hooks
│   │   ├── my-kitchen/           # My Kitchen app legal pages
│   │   ├── mykitchen-free-trial/ # My Kitchen (台所図鑑) intro page
│   │   ├── yomoyo/               # Yomoyo app landing & legal pages
│   │   ├── layout.tsx            # Root layout
│   │   ├── page.tsx              # Home page
│   │   ├── globals.css           # Global styles
│   │   ├── error.tsx             # Error boundary
│   │   ├── global-error.tsx      # Root layout error boundary
│   │   ├── not-found.tsx         # 404 page
│   │   ├── robots.ts             # robots.txt
│   │   └── sitemap.ts            # SEO sitemap
│   ├── config/                   # Site-wide settings
│   │   ├── links.ts              # External (SNS) links
│   │   └── site.ts               # Site URL & shared metadata
│   ├── data/
│   │   └── works.json            # Portfolio works (see Core Features)
│   ├── i18n/                     # Internationalization
│   │   ├── config.ts             # Locale configuration
│   │   ├── context.tsx           # i18n React context
│   │   ├── translations.ts       # Translation strings (ja/en)
│   │   ├── types.ts              # Type definitions
│   │   └── index.ts              # Public exports
│   ├── posts/                    # MDX blog posts
│   │   └── *.mdx                 # Individual posts
│   └── types/                    # TypeScript definitions
│       ├── posts.ts              # Blog post types
│       ├── works.ts              # Portfolio work entry type
│       ├── game-objects.ts       # Game entity types
│       ├── tanka.ts              # Tanka API types
│       └── openGraph.ts          # Open Graph data types
├── public/                       # Static assets
├── img/                          # Image assets
├── scripts/                      # Build & utility scripts
├── .github/                      # GitHub workflows
├── package.json
├── tsconfig.json
├── next.config.mjs
├── tailwind.config.ts
├── postcss.config.mjs
├── eslint.config.mjs
├── .prettierrc
└── vercel.json
```

---

## Core Features

### 1. Blog System

**Location**: `src/app/(pages)/blog/`, `src/posts/`

**Architecture**:

```
Blog Post Flow:
1. MDX files in /src/posts/
2. Pages read the files directly with fs and gray-matter through
   src/app/api/utils/getPostData.tsx (no HTTP request to the API)
   - blog/page.tsx calls getAllPostsMeta() for the list
   - blog/[slug]/page.server.tsx calls getPostBySlug() for one post,
     and getAllPostsMeta() in generateStaticParams
3. ArticleContent renders the post body with next-mdx-remote
4. Syntax highlighting via Prism
5. Math rendering via KaTeX
6. Like counter via GitHub Issues
```

**Limited posts**: `getAllPostsMeta()` and `getAllPosts()` drop posts tagged `限定公開` (`LIMITED_TAG` in `getPostData.tsx`). These posts do not appear in the blog list or the sitemap, and `generateStaticParams` does not build a page for them.

**MDX Frontmatter Schema**:

```yaml
---
title: 'Post Title'
date: '2024-01-01'
tags: ['tag1', 'tag2']
---
```

**Features**:

- GitHub Flavored Markdown
- Code syntax highlighting
- LaTeX math equations
- Auto-generated table of contents
- Like counter (GitHub Issues backend)
- Tag-based filtering
- Search box on the blog list: filters by title, tag, and the start of the body. The search runs in the browser against `/blog/search-index.json`, which is written at build time.
- Tag list with post counts: clicking a tag shows only its posts
- Per-post OG image: the build writes a 1200×630 PNG with the post title to `/blog/<slug>/og.png` (`src/app/(pages)/blog/[slug]/og.png/route.tsx`). Post pages point `og:image` at it and use `twitter:card` `summary_large_image`. Fonts come from `@fontsource/noto-sans-jp`, and emoji are dropped from the title, so rendering makes no network requests.
- Share section at the end of each post (before related posts): a closing note, links to share on X and Hatena Bookmark, and a copy-link button

### 2. 3D Game

**Location**: `src/app/(pages)/game/`, `src/app/components/game/`

**Architecture**:

```
src/app/(pages)/game/
├── page.tsx         # Game page: Scene (Player, Map), Score, Controls, Result
└── Game.css

src/app/components/game/
├── Scene.tsx             # Orthographic 3D canvas
├── Player.tsx            # Player character (3D), carries the light
├── DirectionalLight.tsx  # Shadow-casting light
├── Map.tsx               # Starting grass rows and generated rows
├── Row.tsx               # One row: forest, car lane, or truck lane
├── Forest.tsx            # Forest row (Grass + Tree)
├── CarLane.tsx           # Car row (Road + Car)
├── TruckLane.tsx         # Truck row (Road + Truck)
├── Grass.tsx             # Grass row tile
├── Road.tsx              # Road row tile
├── Tree.tsx              # Tree
├── Car.tsx               # Car
├── Truck.tsx             # Truck
├── Wheel.tsx             # Vehicle wheel
├── Score.tsx             # Score display
├── Score.css
├── Controls.tsx          # Direction buttons; registers arrow-key input (useEventListeners)
├── Controls.css
├── Result.tsx            # Game-over panel with high score
├── Result.css
├── const.ts              # Tile size and tile index range
├── hooks/                # Keyboard input, animation, hit detection
├── utilities/            # Row generation, position/rotation math, key mapping, high-score fetch
└── stores/
    ├── game.ts           # Game status and score (Zustand)
    ├── map.ts            # Row data (Zustand)
    └── player.ts         # Player position and move queue
```

Test files (`*.test.ts` in `stores/` and `utilities/`) are not listed.

**Features**:

- Crossy Road-style gameplay
- Keyboard controls
- Score tracking
- High score persistence
- Orthographic 3D camera

### 3. Tanka Poetry

**Location**: `src/app/(pages)/_tanka/`, `src/app/api/tanka/`

**Backend**: Supabase

**Features**:

- Read-only poem list (`GET /api/tanka`); likes are read with `GET /api/tanka-likes` and set or removed with `POST /api/tanka-likes`
- Tags on each poem, grouped and shown by category (no filtering by tag)
- Likes counted per client IP (stored in the `user_ip` column)
- Pagination

### 4. Internationalization

**Location**: `src/i18n/`

**Supported Locales**: Japanese (ja), English (en)

**Features**:

- Context-based locale management
- localStorage persistence
- URL path detection fallback
- Comprehensive translation keys

### 5. Works (Portfolio)

**Location**: `src/data/works.json`, `src/app/(pages)/skills/works.tsx`

`useWorks` reads `works.json`, picks the text for the current locale, and sorts the works by `date`, newest first.

**Adding a work** (one JSON entry and one image):

1. Put the image at `public/images/works/<id>.png`.
2. Add an entry to `src/data/works.json` with `id`, `image` (`/images/works/<id>.png`), `title` and `description` (each with `ja` and `en`), `tags`, `date` (`YYYY-MM`), and an optional `url`. With `url`, the title becomes an external link.
3. In `tags`, write `tag:<key>` to use the translation at `skills.tags.<key>` in `src/i18n/translations.ts` (for example `tag:personalDevelopment`). Other tags are shown as written.
4. Run `npm test`. `src/data/works.test.ts` checks the required fields, duplicate `id`s, the `date` format, that the image file exists, that `image` is `/images/works/<id>.png`, and that every `tag:` key has a translation.

---

## Component System

### Atomic Design Hierarchy

```
                    ┌─────────────┐
                    │  Templates  │  Page layouts
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │  Organisms  │  Complex sections
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │  Molecules  │  Combined components
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │    Atoms    │  Basic elements
                    └─────────────┘
```

### Atoms (Basic Elements)

| Component      | Purpose             |
| -------------- | ------------------- |
| TitleAnimation | Animated title text |
| SubmitButton   | Form submit button  |
| Highlight      | Text highlighter    |
| LoadingCircle  | Loading spinner     |

### Molecules (Combined Components)

| Component         | Purpose                                                           |
| ----------------- | ----------------------------------------------------------------- |
| BlogCard          | Blog post preview card                                            |
| InputText         | Form input with label                                             |
| Tags              | Tag list display                                                  |
| LikeButton        | Like interaction button                                           |
| CodeBlock         | Syntax-highlighted code                                           |
| BackgroundWrapper | Home page day/night sky background (p5 on desktop, CSS on mobile) |

### Organisms (Complex Sections)

| Component     | Purpose            |
| ------------- | ------------------ |
| BlogGrid      | Grid of blog cards |
| MessageBoard  | Announcements list |
| Form          | Contact form       |
| SkillTimeline | Skills display     |
| WorkList      | Work history       |
| ThemeSwitch   | Dark/light toggle  |

### Templates (Page Layouts)

| Component      | Purpose                      |
| -------------- | ---------------------------- |
| Header         | Site navigation              |
| Footer         | Site footer                  |
| Sidebar        | Page sidebar                 |
| ClientWrapper  | Client-side provider wrapper |
| ArticleContent | Blog article layout          |

---

## Data Flow

### Client-Side Data Fetching

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Component  │────▶│  useEffect  │────▶│  fetch()    │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                               │
┌─────────────┐     ┌─────────────┐     ┌──────▼──────┐
│   Render    │◀────│  useState   │◀────│  API Route  │
└─────────────┘     └─────────────┘     └─────────────┘
```

### Server-Side Data Fetching

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│ Server Comp │────▶│ getPostData │────▶│ src/posts/  │
│   (page)    │     │ fs + matter │     │   *.mdx     │
└──────┬──────┘     └─────────────┘     └─────────────┘
       │
       ▼
┌─────────────┐
│   Render    │
│    HTML     │
└─────────────┘
```

No server component fetches an external API. The blog pages read the local MDX files at build time.

---

## API Routes

### Blog API

**Endpoints**:

- `GET /api/blog` - List posts returned by `getAllPosts`. Takes no query parameters
- `GET /api/blog/[slug]` - Get one post
  - 404 with no body when `slug` fails `isValidSlug` or no post has the `slug` (`postExists` in `src/app/api/utils/getPostData.tsx`)
  - 500 with no body when reading the post throws

**Response** of `GET /api/blog/[slug]` (200):

```typescript
{
  slug: string
  title: string
  date: string
  tags: string[]
  content: string  // Raw MDX content
}
```

### Likes API (GitHub Issues)

**Endpoints**:

- `GET /api/likes?articleId={id}` - Get the like count of an article. Returns `{ articleId, likeCount, issueNumber }`
  - 400 with `{ error }` when `articleId` is missing or does not match `[A-Za-z0-9_-]{1,100}` (`parseArticleId` in `src/app/api/likes/articleIdValidation.ts`)
- `POST /api/likes` - Body `{ articleId, liked }`. Adds 1 to the like count when `liked` is `true`, and subtracts 1 when `liked` is `false` (never below 0). Returns `{ articleId, likeCount, issueNumber, liked }`
  - 400 with `{ error }` when the body is not JSON, `articleId` is missing or does not match `[A-Za-z0-9_-]{1,100}`, or `liked` is not a boolean
  - 429 with `{ error }` when the client IP exceeds the rate limit (`likes` in `src/app/api/utils/rateLimit.ts`). The like count is not written
- `GET /api/likes/bulk?articleIds={id1},{id2},...` - Get like counts for several articles at once. Returns `{ likes: { [articleId]: number } }`. Gets 400 with `{ error }` when `articleIds` is missing or empty, holds more than 100 IDs, or holds an ID that does not match `[A-Za-z0-9_-]{1,100}` (`src/app/api/likes/articleIdValidation.ts`)

`GET /api/likes` and `POST /api/likes` create the Issue `likes-{articleId}` with body `0` and label `blog-likes` when none exists, so `GET /api/likes` also writes to GitHub.

**Storage**: GitHub Issues (title: `likes-{articleId}`)

### Tanka API (Supabase)

**Endpoints**:

- `GET /api/tanka?page={page}&limit={limit}` - List poems, newest first. Returns `{ tanka: TankaData[], pagination: { currentPage, totalItems, totalPages, hasNext, hasPrev } }` (`TankaResponse` in `src/types/tanka.ts`)
  - `page` defaults to 1 and `limit` defaults to 12
  - 400 with `{ error }` when `page` or `limit` is not a string of digits only, `page` is not from 1 to `Number.MAX_SAFE_INTEGER`, or `limit` is not from 1 to 100. An empty value such as `?page=` also gets 400 (`src/app/api/tanka/paginationValidation.ts`)
- `GET /api/tanka-likes?tweetId={id}` - Get the like count of a poem and whether the client IP has liked it
- `POST /api/tanka-likes` - Body `{ tweetId, liked }`. Adds the like of the client IP when `liked` is `true`, and removes it when `liked` is `false`
  - 400 with `{ error }` when the body is not JSON, or `liked` is not a boolean
  - 404 with `{ error }` when no poem has the `tweetId`

Both `/api/tanka-likes` endpoints return `{ tweetId, likeCount, isLiked }`. They get 400 with `{ error }` when `tweetId` is missing, is not a string of digits only, or is greater than `9223372036854775807` (the BIGINT maximum) (`src/app/api/tanka-likes/tweetIdValidation.ts`)

### High Score API (GitHub Issues)

**Endpoints**:

- `GET /api/highscore` - Get the game high score. Returns `{ highScore, issueNumber }`
- `POST /api/highscore` - Body `{ score }`. Saves `score` only when it beats the current high score, and returns `{ highScore, updated }`
  - 400 with `{ error }` when the body is not JSON, or `score` is not an integer from 0 to 100,000 (`src/app/api/highscore/scoreValidation.ts`)
  - 429 with `{ error }` when the client IP exceeds the rate limit. The high score is not written

`GET /api/highscore` and `POST /api/highscore` create the Issue `highscore-game` with body `0` and label `highscore` when no open one exists, so `GET /api/highscore` also writes to GitHub. In that case `GET /api/highscore` returns `{ highScore: 0, issueNumber }` with the number of the new Issue.

**Storage**: GitHub Issue with title `highscore-game` and label `highscore`

### Open Graph API

**Endpoint**: `GET /api/og-fetch?url={url}`

Returns the Open Graph data of `url`. Gets 400 with `{ error }` when `url` is missing or cannot be parsed, is not `http`/`https`, has a hostname that does not resolve, or resolves to a private address (`src/app/api/utils/validatePublicUrl.ts`). Gets 500 when fetching the page fails.

### Tags API

**Endpoint**: `GET /api/tags`

**Query parameters**:

- `category` - Exact match on the tag category
- `search` - Partial match on `name` or `description`. An empty value means no filter. A value containing any of `,` `(` `)` `"` `\`, or longer than 100 characters, gets 400 with `{ error }` and Supabase is not queried (`src/app/api/tags/searchValidation.ts`)

**Response**: `{ tags: [...] }`, sorted by `name` ascending. Each tag has 7 fields:

- `id`, `name`, `slug`, `category`, `description`
- `createdAt` - `created_at` of the `tags` row
- `keywords` - The `tag_dictionary` rows of the tag. An empty array when the tag has none
  - Each element is `{ keyword, matchType, priority }`. `matchType` is `match_type` of the row

**Errors**: 500 with `{ error }` in 3 cases:

- `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is not set: `{ error: 'Supabase configuration is missing' }`. Supabase is not queried
- Supabase returns an error: `{ error: 'Failed to fetch tags data' }`
- An exception is thrown: `{ error: 'Internal server error' }`

---

## State Management

### Game State (Zustand)

```typescript
// src/app/components/game/stores/game.ts
interface StoreState {
  status: 'running' | 'over'
  score: number
  updateScore: (rowIndex: number) => void
  endGame: () => void
  reset: () => void
}
```

### Player State

```typescript
// src/app/components/game/stores/player.ts
export const state = {
  currentRow: number
  currentTile: number
  movesQueue: MoveDirection[]
  ref: Object3D | null
}

export function queueMove(direction: MoveDirection) { ... }
export function stepCompleted() { ... }
export function setRef(ref: Object3D) { ... }
export function reset() { ... }
```

### Map State (Zustand)

```typescript
// src/app/components/game/stores/map.ts
interface StoreState {
  rows: Row[]
  addRows: () => void
  reset: () => void
}
```

### i18n Context

```typescript
// src/i18n/context.tsx
interface I18nContextType {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: TranslationKeys
}
```

### Theme Context

`src/app/layout.tsx` wraps the app in `<ThemeProvider attribute="class">` from `next-themes`. Nothing in `src/` calls `useTheme`. The switch and the display both work on the `dark` class of `<html>`:

- `ThemeProvider` also writes the class (next-themes defaults: storage key `theme`, OS preference on). Its inline script runs before hydration and puts `dark` or `light` on `<html>` from the stored `theme` value, or from `prefers-color-scheme` when nothing is stored. If nothing was stored when the page loaded, it re-applies the OS preference whenever that changes
- `ThemeSwitch` (`src/app/components/organisms/ThemeSwitch.tsx`) offers two choices, light and dark. A click toggles the `dark` class on `<html>` and writes `'light'` or `'dark'` to localStorage under the `theme` key
- On mount, `ThemeSwitch` sets the `dark` class again from the stored `theme` value. With no stored value, it follows the OS `prefers-color-scheme` (`resolveInitialDark` in `src/app/components/organisms/initialTheme.ts`)
- `useIsDarkMode` (`src/app/hooks/useIsDarkMode.ts`) reads the `dark` class and watches it with a `MutationObserver`. On the server it returns `false` (light)

---

## Internationalization

### Configuration

```typescript
// src/i18n/config.ts
import { Locale } from './types'

export const defaultLocale: Locale = 'ja'
export const locales: Locale[] = ['ja', 'en']

export const localeNames: Record<Locale, string> = {
  ja: '日本語',
  en: 'English',
}

export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value)
}

export function getLocaleFromPath(pathname: string): Locale {
  const segments = pathname.split('/').filter(Boolean)
  const firstSegment = segments[0]

  if (isLocale(firstSegment)) {
    return firstSegment
  }

  return defaultLocale
}
```

### Translation Structure

```typescript
// src/i18n/translations.ts
import { Translations } from './types'

export const translations: Translations = {
  ja: {
    common: {
      home: 'ホーム',
      blog: 'ブログ',
      // ...
    },
    blog: {
      title: 'ブログ',
      all: 'すべて',
      findOutMore: 'もっと見る',
      // ...
    },
    // ...
  },
  en: {
    common: {
      home: 'Home',
      blog: 'Blog',
      // ...
    },
    blog: {
      title: 'Blog',
      all: 'All',
      findOutMore: 'Find Out More',
      // ...
    },
    // ...
  },
}
```

### Usage

```typescript
'use client'
import { useI18n } from '@/i18n'

function Component() {
  const { locale, setLocale, t } = useI18n()

  return (
    <div>
      <h1>{t.blog.title}</h1>
      <button onClick={() => setLocale('en')}>English</button>
    </div>
  )
}
```

---

## Theming

### Color Palette

```typescript
// tailwind.config.ts
colors: {
  'main-white': '#F6F6F6',
  'main-black': '#4A4A4A',
  'night-white': '#E0E0E0',
  'night-black': '#2E2E3F',
  'night-teal': '#33A597',
  'night-gray': '#4B4B5A',
  'night-orange': '#FBBF24',
  'like-pink': '#E95B6B',
  sand: '#F3E9D2',
  white: '#FFFFFF',
  gray: '#E5E7E6',
  teal: {
    DEFAULT: '#0F8277',
    50: '#E7F4F2',
    100: '#C3E5E0',
    200: '#97D2CA',
    300: '#5FBAAF',
    400: '#2C9F93',
    500: '#0F8277',
    600: '#0C6E64',
    700: '#0A5952',
    800: '#08453F',
    900: '#06332E',
  },
  orange: {
    DEFAULT: '#F59E0B',
    50: '#FEF3C7',
    800: '#92400E',
  },
}
```

### Dark Mode Implementation

1. **Tailwind Config**: `darkMode: 'class'`
2. **Provider**: `next-themes` ThemeProvider
3. **Usage**: `className="bg-white dark:bg-black"`

### Custom Animations

```typescript
// tailwind.config.ts
animation: {
  'cloud-move-1': 'cloudMove1 30s linear infinite',
  'twinkle-1': 'twinkle 4s ease-in-out infinite',
  'shooting-star-1': 'shootingStar1 6s ease-out infinite',
}
```

---

## Build & Deployment

### Scripts

```json
{
  "dev": "next dev",
  "build": "prettier --write \"src/**/*.{ts,tsx}\" && next build",
  "start": "next start",
  "start:api": "next dev -p 3001",
  "test": "node --import tsx --test $(find src \\( -name '*.test.ts' -o -name '*.test.tsx' -o -name '*.test.mjs' \\))",
  "lint": "run-p -l -c --aggregate-output lint:*",
  "lint:eslint": "eslint . --max-warnings 0",
  "lint:prettier": "prettier --check .",
  "fix": "run-s fix:prettier fix:eslint",
  "fix:eslint": "npm run lint:eslint -- --fix",
  "fix:prettier": "npm run lint:prettier -- --write",
  "deploy": "npm run build && touch out/.nojekyll && git add -f out && git commit -m 'Deploy to GitHub Pages' && git push origin `git subtree split --prefix out master`:gh-pages --force"
}
```

> The `deploy` script is a legacy artifact: with `output: "export"` disabled in `next.config.mjs`, `next build` does not emit `out/`, so `touch out/.nojekyll` fails. The CI workflow below is the canonical deployment path.

### Next.js Configuration

```javascript
// next.config.mjs
{
  images: { unoptimized: true },
  basePath: '/my_site',
  assetPrefix: production ? '/my_site/' : '',
  staticPageGenerationTimeout: 60
}
```

### Environment Variables

| Variable                    | Scope               | Purpose              |
| --------------------------- | ------------------- | -------------------- |
| `NEXT_PUBLIC_API_URL`       | Public (build-time) | API base URL         |
| `GITHUB_TOKEN`              | Server              | GitHub API auth      |
| `GITHUB_OWNER`              | Server              | Repository owner     |
| `GITHUB_REPO`               | Server              | Repository name      |
| `SUPABASE_URL`              | Server              | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server              | Supabase auth        |

`NEXT_PUBLIC_API_URL` is inlined at build time and points the static site at the API host. Its value differs per environment:

| Environment             | Value                                                                         | Source                         |
| ----------------------- | ----------------------------------------------------------------------------- | ------------------------------ |
| Local (`npm run dev`)   | unset → code fallback (`http://localhost:3000/my_site/api` or `/my_site/api`) | `.env.local` (commented out)   |
| Production              | `https://furugen-island.com/my_site/api`                                      | `.env.production`              |
| CI (GitHub Pages build) | `https://my-site-nine-opal.vercel.app/my_site/api`                            | `.github/workflows/nextjs.yml` |
| Docker                  | `/my_site/api`                                                                | `docker-compose.yml`           |

> `API_URL` is declared in `docker-compose.yml` only and is **not referenced anywhere in the source** (`process.env.API_URL` has zero usages); it has no effect on the running app.

### Deployment

**Platform**: GitHub Pages (static site) + Vercel (API)

The site is split into two hosting targets:

- **Static site**: deployed to GitHub Pages by CI.
- **API**: hosted on Vercel; the static site reaches it via `NEXT_PUBLIC_API_URL`.

**vercel.json** configures a redirect and `git.deploymentEnabled` (not a framework preset):

```json
{
  "redirects": [
    { "source": "/", "destination": "/my_site", "permanent": true }
  ],
  "git": {
    "deploymentEnabled": {
      "dependabot/**": false,
      "feat/issue-*-overnight": false
    }
  }
}
```

`git.deploymentEnabled` stops Vercel from creating deployments for `dependabot/**` and `feat/issue-*-overnight` branches (Issue #318). Their preview deployments filled the free Deployment Storage quota, and nobody uses them: overnight PRs are checked by the local gate (`npm ci` and `npm run build`) before merge. Vercel deploys every branch not listed, so `main` production deploys and other previews stay on. The keys use minimatch syntax; see https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled.

**Canonical build & deploy (`.github/workflows/nextjs.yml`)**:

1. Triggered by a push to `main` (or manual `workflow_dispatch`).
2. `actions/configure-pages` injects `output: export` (via `static_site_generator: next`) so the build produces a static export — `next.config.mjs` keeps `output: "export"` commented out and relies on this.
3. `NEXT_PUBLIC_API_URL` is set to the Vercel API URL.
4. The step `Exclude API route handlers from static export` deletes every route handler before the build:
   ```bash
   find src/app/api \( -name 'route.tsx' -o -name 'route.ts' \) -delete
   ```
   `output: export` cannot build `force-dynamic` or request-dependent route handlers (it stops with `export const dynamic = "force-dynamic" on page "/api/og-fetch" cannot be used with "output: export"`). The API runs on Vercel, so the static build does not need them.
5. `next build` emits the static site to `out/` (no `out/api`).
6. `actions/upload-pages-artifact` uploads `out/`, and `actions/deploy-pages` publishes it to GitHub Pages.

The exclusion holds only while these rules hold:

- Put dynamic route handlers only in `src/app/api/**/route.ts(x)`. A dynamic handler elsewhere survives the delete and breaks the Pages build.
- A `force-static` route handler may live outside `src/app/api`. It survives the delete, and the Pages build writes its response to `out/` (for example, `src/app/(pages)/blog/search-index.json/route.ts` becomes `out/blog/search-index.json`).
- Do not import a route file from a page or component. CI deletes it, so the import breaks the build.
- Non-route modules under `src/app/api` stay in the build. For example, the blog pages and `src/app/sitemap.ts` import `src/app/api/utils/getPostData.tsx`, so it must keep working in a static build.

**Reproducing the Pages build locally**:

Run these steps in a separate worktree, not in your checkout. Steps 3 and 4 edit and delete tracked files, so running them in your checkout would destroy uncommitted changes to `src/app/api` and `next.config.mjs`. The worktree checks out `HEAD`, so commit what you want to test first.

1. `git worktree add --detach ../my_site-pages-build HEAD`, then run steps 2–5 inside `../my_site-pages-build`.
2. Run `npm ci` so `node_modules` matches the lock file. Stale dependencies can fail the build with type errors unrelated to the export.
3. Uncomment `// output: "export",` in `next.config.mjs`.
4. `find src/app/api \( -name 'route.tsx' -o -name 'route.ts' \) -delete`
5. `npx next build`, then check that `out/` exists and `out/api` does not.
6. From your checkout, run `git worktree remove --force ../my_site-pages-build`. The worktree has modified tracked files, so `git worktree remove` refuses without `--force`.

The custom domain (`furugen-island.com`) is configured outside this repository (no `CNAME` file is tracked here).

---

## Performance Optimizations

1. **Static Generation**: Blog posts use `generateStaticParams()`
2. **Images**: The site uses the Next.js `Image` component (`next/image`), but `next.config.mjs` sets `images: { unoptimized: true }`, so Next.js does not optimize the images.
3. **Code Splitting**: Dynamic imports for heavy components
4. **Fonts**: `src/app/layout.tsx` imports `@fontsource-variable/*` packages, so the fonts are self-hosted. Nothing preloads them.

---

## Security Considerations

1. **Environment Variables**: Sensitive data in server-only env vars
2. **API Validation**: Input validation on all API routes
3. **Authentication**: Service role keys for database operations

### Supabase keys and Row Level Security

- Use the service-role key (`SUPABASE_SERVICE_ROLE_KEY`) only on the server: the API routes on Vercel and the Python scripts in GitHub Actions. Never give it a `NEXT_PUBLIC_` prefix.
- Do not use the anon (publishable) key in the frontend. The frontend has no reason to reach the database directly: only the API on Vercel, using the service role, writes likes and checks whether an IP has liked a tanka. `src/supabase-rls-migration.test.ts` fails if `NEXT_PUBLIC_SUPABASE` or `SUPABASE_ANON_KEY` appears under `src`.
- RLS is a second layer. `scripts/migrations/008_enable_rls.sql` enables it on every table. Only `tanka` and `tags` have a policy, and it allows `SELECT` to `anon` and `authenticated`. No table has a write policy, so only the service role can write.
- `tanka_likes` has a `user_ip` column. It has RLS enabled and no policy, and 008 revokes all privileges on it from `anon` and `authenticated`. A direct `SELECT` by either role fails with `permission denied for table tanka_likes`. Without the `REVOKE`, the missing policy would only make the `SELECT` return zero rows.
- `anon` and `authenticated` can read like counts only through the view `tanka_like_counts` (`tweet_id`, `tanka`, `created_at`, `like_count`). 008 grants `SELECT` on it to both roles. Do not add `user_ip` or `liked_at` to the view.
- The view does not set `security_invoker`, on purpose. It runs with its owner's privileges, so it counts rows in `tanka_likes` past RLS and the `REVOKE`, but it returns only counts. With `security_invoker = on`, the view would read `tanka_likes` as `anon`, hit the `REVOKE`, and `anon` could no longer read the counts.
- The site still gets like counts from `/my_site/api/tanka-likes`, which counts rows in `tanka_likes` with the service role. The `REVOKE` does not touch the service role, so the counts on the /tanka page stay the same.
- The service role bypasses RLS. RLS does not protect the data if the service-role key leaks.
- When you add a table, enable RLS on it in the same migration. The test above fails if a table created in `scripts/migrations` lacks `ENABLE ROW LEVEL SECURITY`.

### Applying 008_enable_rls.sql and rolling it back

008 is not applied to production yet. Apply it only after the CEO approves. The rollback SQL lives in one place, the header comment of `scripts/migrations/008_enable_rls.sql`; this section points to it instead of copying it.

0. Before you apply it, record the current state.
   - Run this query and keep the result:
     ```sql
     SELECT table_name, grantee, privilege_type
     FROM information_schema.role_table_grants
     WHERE table_name IN ('tanka_likes', 'tanka_like_counts')
       AND grantee IN ('anon', 'authenticated');
     ```
   - Pick one tanka. Record `likeCount` from `GET /my_site/api/tanka-likes?tweetId=<id>` on the Vercel API, and the count the /tanka page shows for it.
1. In the Supabase SQL Editor, run the whole of `008_enable_rls.sql`.
2. Check the result.
   - (a) A direct `SELECT` by `anon` fails with `permission denied for table tanka_likes`:
     ```sql
     BEGIN; SET LOCAL ROLE anon; SELECT * FROM tanka_likes LIMIT 1; ROLLBACK;
     ```
   - (b) The same query with `SET LOCAL ROLE authenticated` fails the same way.
   - (c) `anon` can read the counts from the view:
     ```sql
     BEGIN; SET LOCAL ROLE anon; SELECT tweet_id, like_count FROM tanka_like_counts LIMIT 5; ROLLBACK;
     ```
   - (d) An `INSERT` by `anon` fails with `permission denied for table tanka_likes`:
     ```sql
     BEGIN; SET LOCAL ROLE anon; INSERT INTO tanka_likes (tweet_id, user_ip) VALUES (<id>, '192.0.2.1'); ROLLBACK;
     ```
   - (e) The API and the /tanka page show the same `likeCount` as in step 0.
   - (f) Like the tanka on the /tanka page: the count goes up by one. Unlike it: the count goes back. This shows that writes by the service role still work.
3. To roll back, run the rollback SQL in the header comment of `008_enable_rls.sql`. Then run the query from step 0 again and check that the privileges match what you recorded. The rollback SQL assumes the step 0 record shows the Supabase default (`anon` and `authenticated` hold all privileges on `tanka_likes`). If your record differs, change its `GRANT` to match the record. The header also says when to revoke the `SELECT` on `tanka_like_counts`.

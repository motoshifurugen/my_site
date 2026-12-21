# Coding Rules & Conventions

This document defines the coding standards and architectural patterns for this project.

## Table of Contents

1. [TypeScript Rules](#typescript-rules)
2. [React & Next.js Patterns](#react--nextjs-patterns)
3. [Component Architecture](#component-architecture)
4. [Styling Guidelines](#styling-guidelines)
5. [State Management](#state-management)
6. [API & Data Fetching](#api--data-fetching)
7. [File & Folder Structure](#file--folder-structure)
8. [Git & Version Control](#git--version-control)

---

## TypeScript Rules

### Strict Mode

- TypeScript strict mode is enabled (`strict: true`)
- All code must pass strict type checking

### Type Definitions

```typescript
// Good: Interface for props
interface BlogCardProps {
  title: string
  slug: string
  date: string
  tags: string[]
}

// Good: Type for union types
type Locale = 'ja' | 'en'
type Status = 'running' | 'over'

// Avoid: any type
const data: any = fetchData() // Bad
const data: Post[] = fetchData() // Good
```

### Naming Conventions

| Type      | Convention       | Example         |
| --------- | ---------------- | --------------- |
| Interface | PascalCase       | `BlogCardProps` |
| Type      | PascalCase       | `PostType`      |
| Enum      | PascalCase       | `Direction`     |
| Generic   | Single uppercase | `T`, `K`, `V`   |

### Import Order (prettier-plugin-organize-imports)

Prettier runs `prettier-plugin-organize-imports` (the only entry in `plugins` in `.prettierrc`). The plugin calls the TypeScript `organizeImports` action, which:

- sorts imports by module name within each block of consecutive imports
- keeps blank lines between import blocks; never moves an import across a blank line
- sorts the names inside each import (`{ useEffect, useState }`)
- removes unused imports

It does not create groups on its own (React, Next.js, external, `@/`, relative, or type). In `src/app/components/templates/ArticleContent.tsx`, lines 1-5 (external) and lines 7-13 (`@/`) stay apart only because line 6 is blank. Lines 15-19 have no blank line between them, so `@/config/site`, the type import from `@/types/posts`, `prismjs/...`, and `react` are sorted together by name. With no blank line, `src/app/layout.tsx` starts like this after formatting:

```typescript
import ClientWrapper from '@/app/components/templates/ClientWrapper'
import { SITE_URL, baseOpenGraph } from '@/config/site'
import '@fortawesome/fontawesome-svg-core/styles.css'
import { GoogleAnalytics } from '@next/third-parties/google'
import type { Metadata } from 'next'
import { ThemeProvider } from 'next-themes'
```

Do not sort imports by hand. Run `npm run fix` to rewrite them and `npm run lint` to check them.

---

## React & Next.js Patterns

### Server vs Client Components

```typescript
// Server Component (default) - No directive needed
// Use for: Static content, data fetching, metadata
export default async function Page() {
  const data = await fetchData()
  return <div>{data.title}</div>
}

// Client Component - Requires directive
'use client'
// Use for: useState, useEffect, event handlers, browser APIs
export default function InteractiveComponent() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(c => c + 1)}>{count}</button>
}
```

### When to Use `'use client'`

- Using React hooks (useState, useEffect, useContext, etc.)
- Using browser APIs (window, document, localStorage)
- Event handlers (onClick, onChange, etc.)
- Using context providers
- Animation libraries (GSAP, Framer Motion)

### Component Structure

```typescript
'use client' // Only if needed

import { useI18n } from '@/i18n'
import { useEffect, useState } from 'react'

interface ComponentProps {
  title: string
  children?: React.ReactNode
}

export default function Component({ title, children }: ComponentProps) {
  // 1. Hooks
  const { t } = useI18n()
  const [state, setState] = useState<string>('')

  // 2. Effects
  useEffect(() => {
    // Side effects
  }, [])

  // 3. Handlers
  const handleClick = () => {
    setState('clicked')
  }

  // 4. Render
  return (
    <div className="container">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
```

### Custom Hooks

```typescript
// File: src/app/hooks/useLikeCounts.ts (abridged)
export const useLikeCounts = (slugs: string[]): Record<string, number> => {
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({})
  const slugsKey = slugs.join(',')

  useEffect(() => {
    if (slugsKey === '') {
      return
    }

    fetchLikeCounts(slugsKey.split(',')).then((likes) => {
      if (likes !== null) {
        setLikeCounts(likes)
      }
    })
  }, [slugsKey])

  return likeCounts
}
```

---

## Component Architecture

### Atomic Design Structure

```
components/
├── atoms/       # Smallest, indivisible elements
├── molecules/   # Combinations of atoms
├── organisms/   # Complex, self-contained sections
├── templates/   # Page-level layouts
└── game/        # Domain-specific (3D game)
```

### Atoms

- Single responsibility
- No internal state (unless necessary)
- Receive all data via props
- Examples: Button, Input, Icon, Text

```typescript
// atoms/SubmitButton.tsx
interface SubmitButtonProps {
  label: string
  disabled?: boolean
  onClick: () => void
}

export default function SubmitButton({ label, disabled, onClick }: SubmitButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-2 bg-teal-500 text-white rounded"
    >
      {label}
    </button>
  )
}
```

### Molecules

- Compose multiple atoms
- May have local state
- Handle simple interactions
- Examples: BlogCard, InputText, Tags

### Organisms

- Complex, self-contained sections
- Can fetch their own data
- May use context
- Examples: BlogGrid, Header, Footer

### Templates

- Define page layouts
- Handle global state
- Wrap with providers
- Examples: ClientWrapper, ArticleContent

---

## Styling Guidelines

### Tailwind CSS First

```tsx
// Good: Use Tailwind utilities
<div className="flex items-center gap-4 p-4 bg-main-white dark:bg-main-black">

// Avoid: Inline styles
<div style={{ display: 'flex', alignItems: 'center' }}>
```

### Dark Mode

```tsx
// Always consider dark mode
<p className="text-main-black dark:text-main-white">

// Background colors
<div className="bg-main-white dark:bg-main-black">
```

### Custom Theme Colors

Use defined colors from `tailwind.config.ts`:

- `main-white`, `main-black` - Primary backgrounds
- `night-white`, `night-black` - Night theme
- `night-teal`, `night-gray`, `night-orange` - Accents
- `teal-50` to `teal-900` - Teal palette
- `orange` - Accent color
- `like-pink` - Like button color

### Responsive Design

```tsx
// Mobile first approach
<div className="px-4 md:px-8 xl:px-16">
<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
```

### CSS Modules (When Needed)

Use for component-specific styles that can't be achieved with Tailwind:

```typescript
import styles from './ArticleContent.module.css'

<article className={styles.content}>
```

### Animation Classes

Custom animations defined in Tailwind config:

- `animate-cloud-*` - Cloud movement
- `animate-twinkle-*` - Star twinkling
- `animate-shooting-star-*` - Shooting stars

---

## State Management

### Local State (useState)

Use for component-specific state:

```typescript
const [isOpen, setIsOpen] = useState(false)
```

### Context (Global Settings)

Use for app-wide settings:

- `useI18n()` - Locale and translations
- `useTheme()` - Dark/Light mode

### Zustand (Complex State)

Use for complex, shared state (e.g., game):

```typescript
// stores/game.ts
import { create } from 'zustand'

interface GameStore {
  score: number
  status: 'running' | 'over'
  updateScore: (score: number) => void
  endGame: () => void
}

export const useGameStore = create<GameStore>((set) => ({
  score: 0,
  status: 'running',
  updateScore: (score) => set({ score }),
  endGame: () => set({ status: 'over' }),
}))
```

---

## API & Data Fetching

### API Route Structure

```typescript
// src/app/api/highscore/route.tsx (abridged)
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const highScoreData = await getHighScore()
    return NextResponse.json(highScoreData)
  } catch (error) {
    console.error('最高スコア取得エラー:', error)
    return NextResponse.json(
      { error: '最高スコアの取得に失敗しました' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'リクエストボディが不正です' },
      { status: 400 },
    )
  }

  const { score } = (body ?? {}) as { score?: unknown }

  if (!isValidScore(score)) {
    return NextResponse.json({ error: 'scoreが不正です' }, { status: 400 })
  }

  // rate limit check (429) omitted

  try {
    const current = await getHighScore()
    if (score > current.highScore) {
      await setHighScore(score, current.issueNumber)
      return NextResponse.json({ highScore: score, updated: true })
    } else {
      return NextResponse.json({ highScore: current.highScore, updated: false })
    }
  } catch (error) {
    console.error('最高スコア更新エラー:', error)
    return NextResponse.json(
      { error: '最高スコアの更新に失敗しました' },
      { status: 500 },
    )
  }
}
```

A success response omits `status` and returns 200. Invalid input returns 400, a rate-limited request 429, and an exception 500.

### Server-Side Fetching

Server Components do not fetch an external API. They read the local `src/posts/*.mdx` files at build time through `src/app/api/utils/getPostData.tsx`.

```tsx
// src/app/(pages)/blog/page.tsx
import { getAllPostsMeta } from '@/app/api/utils/getPostData'
import ArticleList from '@/app/components/templates/ArticleList'

export default async function Blog() {
  const posts = await getAllPostsMeta()

  return <ArticleList initialPosts={posts} />
}
```

```tsx
// src/app/(pages)/blog/[slug]/page.server.tsx
import { getAllPostsMeta, getPostBySlug } from '@/app/api/utils/getPostData'

export async function generateStaticParams() {
  const posts = await getAllPostsMeta()
  return posts.map((post) => ({
    slug: post.slug,
  }))
}

export const getBlogArticle = async (slug: string) => {
  return await getPostBySlug(slug)
}
```

### Client-Side Fetching

The API runs on Vercel under the basePath, at `/my_site/api`. A relative path such as `/api/likes` skips the basePath and does not reach it. Call the API through `NEXT_PUBLIC_API_URL`.

```typescript
// src/app/components/molecules/LikeButton.tsx (abridged)
useEffect(() => {
  const fetchLikeInfo = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/likes?articleId=${articleId}`,
      )

      if (response.ok) {
        const data = await response.json()
        setLikeCount(data.likeCount)
      }
    } catch (error) {
      console.error(error)
    }
  }
  fetchLikeInfo()
}, [articleId])
```

---

## File & Folder Structure

### Naming Conventions

| Type       | Convention            | Example                     |
| ---------- | --------------------- | --------------------------- |
| Component  | PascalCase            | `BlogCard.tsx`              |
| Hook       | camelCase with `use`  | `useLikeCounts.ts`          |
| Utility    | camelCase             | `formatDate.ts`             |
| Type file  | camelCase             | `posts.ts`                  |
| CSS Module | PascalCase.module.css | `ArticleContent.module.css` |
| API route  | route.ts              | `api/blog/route.ts`         |

### Page Files

```
(pages)/
├── blog/
│   ├── page.tsx           # Blog list page
│   └── [slug]/
│       ├── page.tsx       # Client component
│       └── page.server.tsx # Server component (if needed)
```

### Component Files

```
components/
├── atoms/
│   └── SubmitButton.tsx
├── molecules/
│   └── BlogCard.tsx
└── organisms/
    └── BlogGrid.tsx
```

---

## Git & Version Control

### Commit Messages

Follow conventional commits:

```
feat: add dark mode toggle
fix: resolve blog pagination issue
refactor: reorganize component structure
docs: update README
style: format code with prettier
test: add unit tests for hooks
```

### Branch Naming

```
feature/add-comment-system
fix/blog-loading-error
refactor/component-structure
```

### Pre-commit

No git hook runs on commit, so run these by hand before you commit:

- `npm run lint` must pass (ESLint with `--max-warnings 0` and `prettier --check .`)
- `npm test` must have no failures
- Fix formatting and auto-fixable lint errors with `npm run fix`

---

## Internationalization (i18n)

### Adding Translations

1. Add keys to `src/i18n/translations.ts`
2. Add both Japanese (ja) and English (en) values
3. Use in components:

```typescript
const { t } = useI18n()
return <h1>{t.blog.title}</h1>
```

### Translation Structure

```typescript
// src/i18n/translations.ts
export const translations = {
  ja: {
    blog: {
      title: 'ブログ',
      readMore: '続きを読む',
    },
  },
  en: {
    blog: {
      title: 'Blog',
      readMore: 'Read more',
    },
  },
}
```

---

## Performance Guidelines

### Image Optimization

- Use Next.js `<Image>` component
- Provide width and height
- Use appropriate formats (WebP preferred)

### Code Splitting

- Use dynamic imports for heavy components:

```typescript
const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <LoadingSpinner />,
})
```

### Caching

- Use appropriate cache strategies in fetch
- Leverage Next.js static generation where possible

---

## Security

### Environment Variables

- Never commit secrets to git
- Use `.env.local` for local development
- Prefix public variables with `NEXT_PUBLIC_`

### API Security

- Validate all inputs
- Use appropriate authentication for protected routes
- Sanitize user-generated content

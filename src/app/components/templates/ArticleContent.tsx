import { MDXRemote } from 'next-mdx-remote/rsc'
import rehypeKatex from 'rehype-katex'
import rehypeSlug from 'rehype-slug'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

import Highlight from '@/app/components/atoms/Highlight'
import CodeBlock from '@/app/components/molecules/CodeBlock'
import LikeButton from '@/app/components/molecules/LikeButton'
import Tags from '@/app/components/molecules/Tags'
import ArticleShare from '@/app/components/organisms/ArticleShare'
import RelatedArticles from '@/app/components/organisms/RelatedArticles'
import Sidebar from '@/app/components/templates/Sidebar'

import EmbedArticle from '@/app/components/molecules/EmbedArticle'
import { articleUrl } from '@/config/site'
import type { Post, PostMeta } from '@/types/posts'
import 'prismjs/themes/prism-tomorrow.css'
import React, { JSX, ReactNode } from 'react'

import styles from './ArticleContent.module.css'
import { parseCodeClassName } from './parseCodeClassName'

interface ArticleContentProps {
  blogArticle: Post
  relatedPosts: PostMeta[]
  SidebarComponents: React.ReactNode[]
}

const codeBlockComponents = {
  code: (
    props: JSX.IntrinsicAttributes & {
      className?: string
      children?: ReactNode
    },
  ) => {
    // インラインコードの場合（preタグでラップされていない場合）
    if (!props.className) {
      return (
        <code className="rounded-bar bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-rose-600 dark:bg-slate-800 dark:text-rose-400">
          {String(props.children)}
        </code>
      )
    }

    // コードブロックの場合
    const content = String(props.children || '')
    const { language, fileName } = parseCodeClassName(props.className)

    return (
      <CodeBlock language={language} fileName={fileName}>
        {content}
      </CodeBlock>
    )
  },
  pre: (props: JSX.IntrinsicAttributes & { children?: ReactNode }) => {
    return <div {...props} />
  },
  p: (props: JSX.IntrinsicAttributes & { children?: ReactNode }) => (
    <div {...props} className={styles.articleParagraph} />
  ),
  a: (
    props: JSX.IntrinsicAttributes & { href?: string; children?: ReactNode },
  ) => {
    const { href, children } = props
    if (href && href.startsWith('http')) {
      return <EmbedArticle url={href} />
    }
    return <a {...props}>{children}</a>
  },
}

const ArticleContent: React.FC<ArticleContentProps> = ({
  blogArticle,
  relatedPosts,
  SidebarComponents,
}) => {
  return (
    // スマホでは page の section の px-4 を -mx-4 で打ち消し、記事の面を画面の端まで広げる
    <div className="-mx-4 mb-10 flex min-h-screen max-w-screen-lg justify-start sm:mx-0 sm:w-full md:max-w-full">
      <div
        className={`w-full max-w-full bg-white px-5 pb-12 pt-6 text-main-black dark:bg-night-gray dark:text-night-white sm:rounded-surface sm:px-6 sm:shadow-card md:p-10 xl:px-16 ${styles.articleContent}`}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-main-black dark:text-night-white">
            {blogArticle.date}
          </p>
          <LikeButton articleId={blogArticle.slug} />
        </div>
        <h1 className="text-main-black dark:text-night-white">
          {blogArticle.title}
        </h1>
        {blogArticle.tags && (
          <div className="my-6">
            <Tags tags={blogArticle.tags} />
          </div>
        )}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.18.10/dist/katex.min.css"
          integrity="sha384-rdqqrpVNEfmY6hsVFS50HU5L84tWeMdr4XpF+TJPvLR6e8YxPgRyDzzpawPHMQE6"
          crossOrigin="anonymous"
        />
        {/* 目次表示に必要 */}
        <div className="target-toc">
          <MDXRemote
            source={blogArticle.content}
            components={{ ...codeBlockComponents, Highlight }}
            options={{
              mdxOptions: {
                remarkPlugins: [remarkGfm, remarkMath],
                rehypePlugins: [rehypeKatex, rehypeSlug],
              },
            }}
          />
        </div>
        {/* .target-toc の外に置き、共有欄と関連記事の見出しを目次に混ぜない */}
        <ArticleShare
          title={blogArticle.title}
          url={articleUrl(blogArticle.slug)}
        />
        <RelatedArticles posts={relatedPosts} />
      </div>
      <div className="flex-grow lg:ml-10">
        <Sidebar SidebarComponents={SidebarComponents} />
      </div>
    </div>
  )
}

export default ArticleContent

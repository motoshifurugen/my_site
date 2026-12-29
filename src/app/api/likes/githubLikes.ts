// app/api/likes/githubLikes.ts
// ブログのいいね数（GitHub Issues に保存）へのデータアクセスを集約するモジュール。
// いいねは title `likes-{slug}` / label `blog-likes` の Issue として管理される。
import { Octokit } from '@octokit/rest'

export const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
})

const GITHUB_OWNER = process.env.GITHUB_OWNER || ''
const GITHUB_REPO = process.env.GITHUB_REPO || ''

export const LIKES_ISSUE_LABEL = 'blog-likes'

export const likeIssueTitle = (articleId: string): string =>
  `likes-${articleId}`

// Issue の body からいいね数を解析する。数値でなければ 0。
export const parseLikeCount = (body: string): number => {
  const count = parseInt(body.trim(), 10)
  return isNaN(count) ? 0 : count
}

const LIKES_ISSUES_PER_PAGE = 100

// 複数 slug のいいね数を、blog-likes の open な Issue をまとめて読んで集計する
// （slug ごとに問い合わせず、サーバ側 N+1 を作らない）。欠損 slug は 0。読み取り専用で Issue は作成しない。
// Issue が 100 件を超えても数えるよう page を 1 から進め、返った件数が per_page 未満のページで止める。
// Issue が 100 件未満なら listForRepo は 1 回で済む。
export const getLikeCountsForSlugs = async (
  slugs: string[],
): Promise<Record<string, number>> => {
  const countByTitle = new Map<string, number>()
  for (let page = 1; ; page++) {
    const openIssues = await octokit.issues.listForRepo({
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
      labels: LIKES_ISSUE_LABEL,
      state: 'open',
      per_page: LIKES_ISSUES_PER_PAGE,
      page,
    })
    for (const issue of openIssues.data) {
      countByTitle.set(issue.title, parseLikeCount(issue.body || '0'))
    }
    if (openIssues.data.length < LIKES_ISSUES_PER_PAGE) break
  }

  const result: Record<string, number> = {}
  for (const slug of slugs) {
    result[slug] = countByTitle.get(likeIssueTitle(slug)) ?? 0
  }
  return result
}

import type { Metadata } from 'next'
import Link from 'next/link'

// 台所図鑑の紹介ページ（検索から入る人向け）。
// 文は Project Perpetual の集客係の品 MK-G-20261206-02（2026-12-06 09:38 JST に CEO が承認）のまま。
// 下げるときはこのディレクトリと sitemap.ts の 1 行を消す。
export const metadata: Metadata = {
  title: '台所図鑑 - 作った料理がカードになる記録アプリ',
  description:
    '台所図鑑は、作った料理がカードになって図鑑に並ぶ記録アプリです。無料で20種類、プレミアムで100種類以上のカードが開きます。7日間無料で試せます。',
}

const APP_STORE_URL = 'https://apps.apple.com/jp/app/id6759046465'
const PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.furugenisland.mykitchen'

export default function MyKitchenFreeTrialPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-bold">
        台所図鑑 - 作った料理がカードになる記録アプリ
      </h1>
      <section className="space-y-4 text-base leading-relaxed">
        <p>
          作った料理が、カードになって図鑑に並ぶ記録アプリ「台所図鑑」です。
        </p>
        <p>
          料理名を記録すると、その料理のカードが図鑑に入ります。SNSに載せるのは少し疲れる、でも作った料理はちゃんと残したい方のための、静かな記録の場所です。
        </p>
        <p>
          無料で20種類のカードが並び、プレミアムでは100種類以上のカードがすべて開きます。初めての方は7日間無料で試せます。無料期間中に解約すれば、料金はかかりません。
        </p>
        <p>料金は月額210円、年額2,000円です。解約はいつでもできます。</p>

        <h2 className="mb-2 mt-6 text-xl font-semibold">ダウンロード</h2>
        <ul className="mb-4 list-disc space-y-1 pl-6">
          <li>
            <a
              href={APP_STORE_URL}
              className="text-teal-500 hover:underline dark:text-night-teal"
            >
              App Store（iPhone）
            </a>
          </li>
          <li>
            <a
              href={PLAY_URL}
              className="text-teal-500 hover:underline dark:text-night-teal"
            >
              Google Play（Android）
            </a>
          </li>
        </ul>

        <p className="mt-6 text-sm">
          <Link
            href="/my-kitchen/terms"
            className="text-teal-500 hover:underline dark:text-night-teal"
          >
            利用規約
          </Link>
          {' ・ '}
          <Link
            href="/my-kitchen/privacy"
            className="text-teal-500 hover:underline dark:text-night-teal"
          >
            プライバシーポリシー
          </Link>
          {' ・ '}
          <Link
            href="/my-kitchen/legal"
            className="text-teal-500 hover:underline dark:text-night-teal"
          >
            特定商取引法に基づく表記
          </Link>
        </p>
      </section>
    </main>
  )
}

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'プライバシーポリシー（NGワード即時チェッカー）',
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-2 text-3xl font-bold">プライバシーポリシー</h1>
      <p className="mb-6 text-base">
        NGワード即時チェッカー（Chrome 拡張機能）
      </p>
      <section className="space-y-4 text-base leading-relaxed">
        <p>
          本プライバシーポリシーは、Chrome
          拡張機能「NGワード即時チェッカー」（以下「本拡張機能」）における、情報の取り扱いについて定めるものです。
        </p>

        <h2 className="mb-2 mt-6 text-xl font-semibold">1. 提供者</h2>
        <ul className="mb-4 list-disc space-y-1 pl-6">
          <li>提供者：Furugen Island Lab</li>
          <li>連絡先：furugen.island.lab@gmail.com</li>
        </ul>

        <h2 className="mb-2 mt-6 text-xl font-semibold">2. 扱う情報</h2>
        <p>
          本拡張機能は、入力したテキストや閲覧の履歴を外部のサーバーへ送りません。開発者が受け取ることもありません。
        </p>
        <ul className="mb-4 list-disc space-y-1 pl-6">
          <li>
            本拡張機能は、開いたページの入力欄に書いたテキストを、ブラウザの中だけで調べます。すべてのページの入力欄が対象です。
          </li>
          <li>
            調べた結果と、入力の先頭 2,000
            字までを、ポップアップに表示するためにブラウザのメモリに置きます。置く単位はタブごとで、タブを閉じると消えます。
          </li>
          <li>ディスクへの保存はしません。</li>
        </ul>

        <h2 className="mb-2 mt-6 text-xl font-semibold">3. 権限</h2>
        <p>
          本拡張機能は、Chrome
          の権限（permissions・host_permissions）を一つも求めません。外部と通信するための権限もありません。
        </p>
        <p className="mt-2">
          ポップアップは、いま開いているタブの番号だけを使って結果を表示します。ページの
          URL やタイトルは読みません。
        </p>

        <h2 className="mb-2 mt-6 text-xl font-semibold">4. 第三者への提供</h2>
        <p>
          しません。本拡張機能には、利用状況の計測、解析のための部品、広告を入れていません。
        </p>

        <h2 className="mb-2 mt-6 text-xl font-semibold">5. 変更</h2>
        <p>
          このポリシーを変えるときは、拡張機能の更新のときにバージョンの履歴とあわせて知らせます。
        </p>

        <h2 className="mb-2 mt-6 text-xl font-semibold">6. 問い合わせ</h2>
        <p>furugen.island.lab@gmail.com までご連絡ください。</p>

        <p className="mt-6 text-sm">最終更新日：2026年12月23日</p>
      </section>
    </main>
  )
}

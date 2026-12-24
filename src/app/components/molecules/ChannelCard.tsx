import React from 'react'
import { FiExternalLink } from 'react-icons/fi'

interface ChannelCardProps {
  href: string
  icon: React.ReactNode
  label: string
}

// 外部発信チャンネル（Zenn / note 等）への導線を 1 枚描画する汎用カード。
// 記事一覧より主張しないよう、hover 浮き上がりを付けず、枠線を使わない面だけの控えめな装飾にする（#229・#583）。
const ChannelCard: React.FC<ChannelCardProps> = ({ href, icon, label }) => {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-surface bg-white p-4 text-main-black transition-colors duration-300 hover:bg-teal-50 dark:bg-night-gray dark:text-night-white dark:hover:bg-night-teal/20"
    >
      <span className="text-2xl" aria-hidden="true">
        {icon}
      </span>
      <span className="flex-grow font-bold">{label}</span>
      <FiExternalLink className="opacity-60" aria-hidden />
    </a>
  )
}

export default ChannelCard

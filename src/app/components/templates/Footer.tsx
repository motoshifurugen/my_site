'use client'

import { externalLinks } from '@/config/links'
import { useI18n } from '@/i18n'
import { faPlane } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import Link from 'next/link'
import { FaGithub } from 'react-icons/fa'
import { FaXTwitter } from 'react-icons/fa6'
import { SiZenn } from 'react-icons/si'
import BeachDecorations from '../atoms/BeachDecorations'

const iconLinks = [
  { href: externalLinks.github, Icon: FaGithub, label: 'GitHub' },
  { href: externalLinks.x, Icon: FaXTwitter, label: 'X' },
  { href: externalLinks.zenn, Icon: SiZenn, label: 'Zenn' },
]

export default function Footer() {
  const { t } = useI18n()
  // #243: コピーライト年は 2024 固定（現在年の動的表示を廃止）
  const year = 2024

  return (
    <div className="relative z-20 bg-sand py-10 dark:bg-night-black">
      <BeachDecorations />
      <footer>
        <div className="container mx-auto p-4">
          <div className="container mt-4 h-auto md:flex md:h-32 md:gap-16">
            <div className="rightFooter mb-8 w-full select-none md:mb-0 md:w-3/4">
              <p className="mb-1 text-lg md:mb-3">Motoshi Furugen</p>
              <p className="flex items-center">
                {t.footer.cities.oka}
                <FontAwesomeIcon
                  icon={faPlane}
                  className="mx-1 text-xs opacity-70"
                />
                {t.footer.cities.hij}
                <FontAwesomeIcon
                  icon={faPlane}
                  className="mx-1 text-xs opacity-70"
                />
                {t.footer.cities.tyo}
                <FontAwesomeIcon
                  icon={faPlane}
                  className="mx-1 text-xs opacity-70"
                />
                {t.footer.cities.bcd}
              </p>
            </div>
            <div className="leftFooter flex w-full flex-col justify-between md:w-1/4">
              <div className="mb-6 flex items-center space-x-6 md:mb-0">
                {iconLinks.map(({ href, Icon, label }) => (
                  <Link
                    key={label}
                    href={href}
                    aria-label={label}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <div className="text-main-black dark:text-night-white">
                      {/* リンク名は aria-label が持つので、アイコンは読み上げから外す */}
                      <Icon size={24} aria-hidden="true" />
                    </div>
                  </Link>
                ))}
                {/* note は react-icons に SiNote が無くテキスト表示のため構造が異なり個別に描画する */}
                <Link
                  href={externalLinks.note}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <div className="text-lg font-bold text-main-black dark:text-night-white">
                    note
                  </div>
                </Link>
              </div>
              <p className="select-none self-end text-main-black/90 dark:text-night-white/80">
                © {year} {t.footer.copyright}
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

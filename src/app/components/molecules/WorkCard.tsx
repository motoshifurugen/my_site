import Image from 'next/image'
import { ReactElement } from 'react'
import { BASE_PATH } from '../../../config/basePath'
import Chip from '../atoms/Chip'

interface WorkCardProps {
  src: string
  alt: string
  title: string | ReactElement
  description: string
  tags: string[]
  date: string
  priority?: boolean
}

const WorkCard: React.FC<WorkCardProps> = ({
  src,
  alt,
  title,
  description,
  tags,
  date,
  priority = false,
}) => {
  return (
    <div className="relative mb-8 overflow-hidden rounded-surface p-5 md:p-6">
      <Image
        src={`${BASE_PATH}${src}`}
        alt={alt}
        width={500}
        height={500}
        className="w-full"
        sizes="(min-width: 768px) 33vw, 100vw"
        preload={priority}
        fetchPriority={priority ? 'high' : undefined}
      />
      <div className="my-2 py-2 md:py-4">
        <div className="noto-sans-jp mb-2 text-lg font-bold text-main-black dark:text-night-white md:text-xl">
          {title}
        </div>
        <p>{description}</p>
      </div>
      <div className="pt-2">
        {tags.map((tag, index) => (
          <Chip key={index} className="bg-gray">
            {tag}
          </Chip>
        ))}
      </div>
      <div className="absolute bottom-0 right-0 bg-white bg-opacity-75 px-4 py-1 text-sm text-main-black dark:text-main-black">
        {date}
      </div>
    </div>
  )
}

export default WorkCard

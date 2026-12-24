import Image from 'next/image'
import React from 'react'
import PageFace from '../organisms/PageFace'

interface MaintenanceTemplateProps {
  title: string
  imagePath: string
}

const MaintenanceTemplate: React.FC<MaintenanceTemplateProps> = ({
  title,
  imagePath,
}) => {
  return (
    <>
      <section>
        <PageFace title={title} subtitle="" mainMessage={<></>} />
      </section>

      <section>
        <div className="flex w-full justify-center">
          <Image
            src={imagePath}
            alt="coming soon"
            width={500}
            height={500}
            className="rounded-surface"
          />
        </div>
      </section>
    </>
  )
}

export default MaintenanceTemplate

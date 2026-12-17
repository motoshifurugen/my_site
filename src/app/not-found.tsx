'use client'

import { BASE_PATH } from '../config/basePath'
import MaintenanceTemplate from './components/templates/MaintenanceTemplate'

export default function NotFound() {
  return (
    <>
      <MaintenanceTemplate
        title="404"
        imagePath={`${BASE_PATH}/images/cats/page_not_found.png`}
      />
    </>
  )
}

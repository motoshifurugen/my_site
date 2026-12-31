import type { OpenGraphData } from '@/types/openGraph'
import React, { useEffect } from 'react'

import { fetchOpenGraphData } from './openGraphApi'

interface OpenGraphFetcherProps {
  url: string
  onFetch: (data: OpenGraphData | null) => void
}

const OpenGraphFetcher: React.FC<OpenGraphFetcherProps> = ({
  url,
  onFetch,
}) => {
  useEffect(() => {
    fetchOpenGraphData(url).then(onFetch)
  }, [url, onFetch])

  return null
}

export default OpenGraphFetcher

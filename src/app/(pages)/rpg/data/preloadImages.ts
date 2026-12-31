type PreloadImageSource = { src: string } | string

type PreloadImageElement = Pick<HTMLImageElement, 'onload' | 'onerror' | 'src'>

export const preloadAllImages = (
  images: readonly PreloadImageSource[],
  onProgress: (progress: number) => void,
  createImage: () => PreloadImageElement = () => new window.Image(),
): Promise<void> => {
  const totalImages = images.length
  let loadedCount = 0

  const loadImage = (imageSrc: PreloadImageSource): Promise<void> => {
    return new Promise((resolve) => {
      const img = createImage()
      const src = typeof imageSrc === 'string' ? imageSrc : imageSrc.src
      img.onload = () => {
        loadedCount++
        onProgress(Math.round((loadedCount / totalImages) * 100))
        resolve()
      }
      img.onerror = () => {
        loadedCount++
        onProgress(Math.round((loadedCount / totalImages) * 100))
        resolve()
      }
      img.src = src
    })
  }

  return Promise.all(images.map(loadImage)).then(() => {})
}

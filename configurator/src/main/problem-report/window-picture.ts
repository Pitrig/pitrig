import type { NativeImage, WebContents } from 'electron'

const MAXIMUM_PICTURE_BYTES = 300 * 1024
const LARGEST_WIDTH = 1600
const PREVIEW_WIDTH = 320
const QUALITIES = [80, 65, 50] as const
const SHRINK = 0.75

export interface WindowPicture {
  jpeg: Buffer
  preview: string
}

export async function captureWindow(contents: WebContents): Promise<WindowPicture | undefined> {
  const image = await contents.capturePage()
  if (image.isEmpty()) return undefined
  const jpeg = fittingJpeg(image)
  if (!jpeg) return undefined
  const preview = image.resize({ width: PREVIEW_WIDTH, quality: 'good' }).toJPEG(70)
  return { jpeg, preview: `data:image/jpeg;base64,${preview.toString('base64')}` }
}

function fittingJpeg(image: NativeImage): Buffer | undefined {
  let width = Math.min(image.getSize().width, LARGEST_WIDTH)
  while (width >= PREVIEW_WIDTH) {
    const scaled = image.resize({ width, quality: 'good' })
    for (const quality of QUALITIES) {
      const jpeg = scaled.toJPEG(quality)
      if (jpeg.length <= MAXIMUM_PICTURE_BYTES) return jpeg
    }
    width = Math.floor(width * SHRINK)
  }
  return undefined
}

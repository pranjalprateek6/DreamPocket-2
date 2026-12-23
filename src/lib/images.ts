/** Crops and shrinks an uploaded picture in the browser so it can be stored with the record. */
export async function toDataUrl(file: File, width: number, height: number): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => { throw new Error('This image could not be read. Try a JPG or PNG.') })
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight)
    const w = img.naturalWidth * scale
    const h = img.naturalHeight * scale
    canvas.getContext('2d')!.drawImage(img, (width - w) / 2, (height - h) / 2, w, h)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}

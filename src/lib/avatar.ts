/** Napravi malu kvadratnu JPEG sliku (128×128) od fotografije, za profil */
export async function imageToAvatar(file: File, size = 128): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Izaberi sliku (JPG, PNG…).')
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Ovu sliku ne mogu da otvorim. Probaj JPG ili PNG.')
  }
  const side = Math.min(bmp.width, bmp.height)
  const sx = (bmp.width - side) / 2, sy = (bmp.height - side) / 2
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, sx, sy, side, side, 0, 0, size, size)
  bmp.close()
  for (const q of [0.85, 0.7, 0.55]) {
    const url = c.toDataURL('image/jpeg', q)
    if (url.length <= 38000) return url
  }
  throw new Error('Slika je prevelika.')
}

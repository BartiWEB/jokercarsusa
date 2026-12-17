/* Miniatura zdjęcia robiona w przeglądarce przed wysłaniem (max 480 px, JPEG) – galerie w panelach ładują
   lekkie miniatury zamiast pełnych zdjęć z telefonu. Gdy przeglądarka nie umie odczytać pliku (np. HEIC) – null. */
window.jcThumb = async function (file, max) {
  max = max || 480;
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return null;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h); bmp.close && bmp.close();
    return await new Promise(r => cv.toBlob(b => r(b), 'image/jpeg', 0.78));
  } catch (e) { return null; }
};
/* FormData: oryginały w „files”, miniatury w „thumbs” (nazwa = numer oryginału) */
window.jcForm = async function (list) {
  const fd = new FormData(), all = [...list];
  all.forEach(f => fd.append('files', f));
  for (let i = 0; i < all.length; i++) { const t = await window.jcThumb(all[i]); if (t) fd.append('thumbs', t, String(i)); }
  return fd;
};

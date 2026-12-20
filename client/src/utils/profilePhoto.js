export const prepareProfilePhoto = (file) => new Promise((resolve, reject) => {
  if (!file || !file.type?.startsWith('image/')) return reject(new Error('Please select a valid image file.'));
  if (file.size > 6 * 1024 * 1024) return reject(new Error('Profile photo must be smaller than 6 MB.'));

  const reader = new FileReader();
  reader.onerror = () => reject(new Error('Unable to read the selected image.'));
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => reject(new Error('The selected image could not be processed.'));
    img.onload = () => {
      const maxSide = 720;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

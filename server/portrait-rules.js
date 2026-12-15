const { HttpError } = require('./security');
const PERSONAL = 20000000; const GLOBAL = 800000000; const MAX = 2000000;
function checkQuota(personal, global, bytes) {
  if (!Number.isSafeInteger(bytes) || bytes<1 || bytes>MAX) throw new HttpError(400,'El retrato debe ocupar como máximo 2 MB.');
  if (Number(personal)+bytes>PERSONAL || Number(global)+bytes>GLOBAL) throw new HttpError(409,'No queda espacio para este retrato. Elimina imágenes sin uso.');
}
async function decodePortrait(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length>MAX) throw new HttpError(400,'Retrato no válido o mayor de 2 MB.');
  try {
    const sharp=require('sharp');
    const image=sharp(buffer,{limitInputPixels:1024*1024,animated:false});
    const metadata=await image.metadata();
    if (metadata.format!=='webp' || metadata.width!==metadata.height || metadata.width>1024 || metadata.pages>1) throw new Error('format');
    // Decodificar y volver a codificar verifica los píxeles y elimina metadatos.
    return await image.webp({quality:88}).toBuffer();
  } catch { throw new HttpError(400,'No se pudo leer el retrato cuadrado WebP (máximo 1024 × 1024).'); }
}
module.exports={checkQuota,decodePortrait,PERSONAL,GLOBAL,MAX};

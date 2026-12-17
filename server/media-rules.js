const {HttpError}=require('./security');
const MAX=4000000,CAMPAIGN=200000000,GLOBAL=800000000;
async function decodeImage(buffer) {
 if(!Buffer.isBuffer(buffer)||!buffer.length||buffer.length>MAX)throw new HttpError(400,'La imagen optimizada debe ocupar como máximo 4 MB.');
 try {
  const image=require('sharp')(buffer,{limitInputPixels:2560*2560,animated:false});const info=await image.metadata();
  if(info.format!=='webp'||info.pages>1||Math.max(info.width,info.height)>2560)throw new Error('format');
  const result=await image.webp({quality:88}).toBuffer();if(result.length>MAX)throw new Error('size');return result;
 }catch{throw new HttpError(400,'Se admite WebP estático, hasta 2560 píxeles y 4 MB.');}
}
function checkCampaignQuota(campaign,global,bytes){
 if(!Number.isSafeInteger(bytes)||bytes<1||bytes>MAX)throw new HttpError(400,'La imagen debe ocupar como máximo 4 MB.');
 if(Number(campaign)+bytes>CAMPAIGN||Number(global)+bytes>GLOBAL)throw new HttpError(409,'No queda espacio: máximo 200 MB por campaña y 800 MB globales. Elimina imágenes sin uso.');
}
module.exports={MAX,CAMPAIGN,GLOBAL,decodeImage,checkCampaignQuota};

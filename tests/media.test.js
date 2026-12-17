const test=require('node:test'),assert=require('node:assert/strict');
const {decodeImage,checkCampaignQuota,MAX,CAMPAIGN,GLOBAL}=require('../server/media-rules');
test('cuotas decimales incluyen reservas y no permiten exceder campaña o total',()=>{
 assert.doesNotThrow(()=>checkCampaignQuota(CAMPAIGN-MAX,GLOBAL-MAX,MAX));
 assert.throws(()=>checkCampaignQuota(CAMPAIGN-MAX+1,0,MAX),e=>e.status===409);
 assert.throws(()=>checkCampaignQuota(0,GLOBAL-MAX+1,MAX),e=>e.status===409);
 assert.throws(()=>checkCampaignQuota(0,0,MAX+1));assert.throws(()=>checkCampaignQuota(0,0,0));
});
test('revalida WebP estático y conserva su proporción',async()=>{
 const sharp=require('sharp');const source=await sharp({create:{width:12,height:6,channels:4,background:'#c1273d55'}}).webp().toBuffer();
 const result=await decodeImage(source),info=await sharp(result).metadata();assert.equal(info.width,12);assert.equal(info.height,6);assert.equal(info.hasAlpha,true);
 await assert.rejects(decodeImage(Buffer.from('archivo falso')));
 const large=await sharp({create:{width:2561,height:1,channels:3,background:'#000'}}).webp().toBuffer();await assert.rejects(decodeImage(large));
});

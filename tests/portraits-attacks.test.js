const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../server/game-rules');
const {checkQuota,decodePortrait,PERSONAL,GLOBAL}=require('../server/portrait-rules');

test('conserva ataques antiguos, admite más de tres y elimina filas vacías',()=>{
  const old=R.newSheet({char_name:'Asha',atk1_name:'Espada',atk1_bonus:'+5'});
  assert.deepEqual(old.attacks,[{name:'Espada',bonus:'+5',damage:''}]);
  const rows=Array.from({length:20},(_,i)=>({name:`Ataque ${i+1}`,bonus:'+4',damage:'1d6'}));
  const current=R.mergeSheet(old,{attacks:[...rows,{name:'',bonus:'',damage:''}]});
  assert.deepEqual(current.attacks,rows);assert.equal(current.atk1_name,'Ataque 1');
  const patched=R.mergeSheet(current,{atk1_name:'Hacha'});
  assert.equal(patched.attacks[0].name,'Hacha');assert.equal(patched.attacks.length,20);
  assert.deepEqual(R.mergeSheet(current,{attacks:[]}).attacks,[]);
  assert.deepEqual(R.mergeSheet(current,{attacks:[]}).atk1_name,'');
  assert.throws(()=>R.sheetPatch({attacks:[{name:'Espada',bonus:'+5',damage:'1d8',owner:'otro'}]}));
  assert.throws(()=>R.sheetPatch({attacks:[{name:'Espada',bonus:5,damage:'1d8'}]}));
  assert.throws(()=>R.sheetPatch({attacks:[{name:'x'.repeat(121),bonus:'',damage:''}]}));
});
test('consulta de fichas antiguas normaliza ataques sin modificar los datos almacenados',()=>{
  const sheet={char_name:'Asha',atk2_name:'Arco'};const copy=structuredClone(sheet);
  const view=R.characterView({owner_id:'yo',sheet},{id:'yo'});
  assert.equal(view.sheet.attacks[0].name,'Arco');assert.deepEqual(sheet,copy);
});
test('las reservas y los límites no permiten superar cuotas',()=>{
  assert.doesNotThrow(()=>checkQuota(PERSONAL-100,GLOBAL-100,100));
  assert.throws(()=>checkQuota(PERSONAL-99,0,100));
  assert.throws(()=>checkQuota(0,GLOBAL-99,100));
  assert.throws(()=>checkQuota(0,0,2000001));
  assert.throws(()=>checkQuota(0,0,0));
});
test('decodifica realmente el retrato y rechaza archivos falsos, rectangulares y sobredimensionados',async()=>{
  const sharp=require('sharp');
  const valid=await sharp({create:{width:32,height:32,channels:3,background:'#ff7722'}}).webp().toBuffer();
  const output=await decodePortrait(valid);const info=await sharp(output).metadata();
  assert.equal(info.format,'webp');assert.equal(info.width,info.height);
  await assert.rejects(decodePortrait(Buffer.from('RIFF archivo falso WEBP')));
  const rectangle=await sharp({create:{width:20,height:10,channels:3,background:'#000000'}}).webp().toBuffer();
  await assert.rejects(decodePortrait(rectangle));
  const large=await sharp({create:{width:1025,height:1025,channels:3,background:'#000000'}}).webp().toBuffer();
  await assert.rejects(decodePortrait(large));
});
test('los valores iniciales y la distribución del creador incluyen los ataques dinámicos',async()=>{
  const fields=require('../shared/sheet.json');
  const {defaults,PAPER_GROUPS,fieldStep}=await import('../shared/creator-model.mjs');
  assert.deepEqual(defaults(fields).attacks,[]);
  assert.equal(fieldStep(fields.find(field=>field[1]==='attacks')),0);
  const assigned=Object.values(PAPER_GROUPS).flat();
  assert.deepEqual([...assigned].sort(),fields.map(field=>field[1]).sort());
  assert.equal(new Set(assigned).size,assigned.length);
});

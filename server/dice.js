const {randomInt}=require('node:crypto');const {HttpError}=require('./security');
const invalid=()=>new HttpError(400,'Fórmula no válida. Usa, por ejemplo, 1d20+3, 2d6 o 2d20kh1. Máximo 100 dados y 20 términos.');
function parseDice(input) {
 if(typeof input!=='string'||input.length>160)throw invalid();const formula=input.replace(/\s+/g,'').toLowerCase();
 const pattern=/([+-]?)(?:(\d*)d(\d+)(?:(kh|kl)(\d+))?|(\d+))/gy;
 const terms=[];let index=0,totalDice=0;
 while(index<formula.length){
  pattern.lastIndex=index;const part=pattern.exec(formula);if(!part|| (terms.length&&!part[1]))throw invalid();index=pattern.lastIndex;
  const sign=part[1]==='-'?-1:1;
  if(part[6]!==undefined){const value=Number(part[6]);if(!Number.isSafeInteger(value)||value>100000)throw invalid();terms.push({sign,value});}
  else {
   const count=Number(part[2]||1),faces=Number(part[3]),keep=part[4]?Number(part[5]):count;totalDice+=count;
   if(!Number.isSafeInteger(count)||count<1||totalDice>100||faces<2||faces>1000||keep<1||keep>count)throw invalid();
   terms.push({sign,count,faces,keep,mode:part[4]||null});
  }
  if(terms.length>20)throw invalid();
 }
 if(!terms.length||!totalDice)throw invalid();return {formula,terms};
}
function rollDice(input,random=(faces)=>randomInt(1,faces+1)) {
 const {formula,terms}=parseDice(input);let total=0;
 const results=terms.map(term=>{
  if('value'in term){total+=term.sign*term.value;return term;}
  const rolls=Array.from({length:term.count},()=>random(term.faces));
  const kept=rolls.map((value,index)=>({value,index})).sort((a,b)=>term.mode==='kl'?a.value-b.value:b.value-a.value).slice(0,term.keep).map(item=>item.index);
  const subtotal=kept.reduce((sum,index)=>sum+rolls[index],0)*term.sign;total+=subtotal;return {...term,rolls,kept,subtotal};
 });return {formula,terms:results,total};
}
module.exports={parseDice,rollDice};

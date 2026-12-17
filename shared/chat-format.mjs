const marks=[['___','underlineitalic'],['***','bolditalic'],['**','strong'],['__','underline'],['~~','strike'],['||','spoiler'],['*','em'],['_','em'],['`','code']];
export function safeLink(value){try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:null;}catch{return null;}}
export function inlineTokens(text,depth=0) {
 if(depth>5)return [{type:'text',value:text}];const tokens=[];let i=0,plain='';const flush=()=>{if(plain){tokens.push({type:'text',value:plain});plain='';}};
 while(i<text.length){
  if(text[i]==='\\'&&i+1<text.length){plain+=text[i+1];i+=2;continue;}
  if(text[i]==='['){const end=text.indexOf('](',i+1),close=end<0?-1:text.indexOf(')',end+2);if(end>i&&close>end){const href=safeLink(text.slice(end+2,close));if(href){flush();tokens.push({type:'link',href,children:inlineTokens(text.slice(i+1,end),depth+1)});i=close+1;continue;}}}
  let found=false;
  for(const [marker,type] of marks)if(text.startsWith(marker,i)){
   const end=text.indexOf(marker,i+marker.length);if(end<=i+marker.length)continue;flush();const value=text.slice(i+marker.length,end);
   tokens.push(type==='code'?{type,value}:{type,children:inlineTokens(value,depth+1)});i=end+marker.length;found=true;break;
  }
  if(!found){plain+=text[i];i++;}
 }flush();return tokens;
}
export function chatBlocks(text) {
 const lines=String(text).split('\n'),result=[];let list=null;
 for(let i=0;i<lines.length;i++) {
  const line=lines[i];
  if(line.startsWith('```')){const code=[];while(++i<lines.length&&!lines[i].startsWith('```'))code.push(lines[i]);result.push({type:'codeblock',value:code.join('\n')});list=null;continue;}
  const bullet=line.match(/^\s*(?:([-*])|\d+([.]))\s+(.+)$/);
  if(bullet){const type=bullet[1]?'ul':'ol';if(!list||list.type!==type){list={type,items:[]};result.push(list);}list.items.push(inlineTokens(bullet[3]));continue;}
  list=null;const heading=line.match(/^(#{1,3})\s+(.+)$/);
  if(heading)result.push({type:'heading',level:heading[1].length,children:inlineTokens(heading[2])});
  else if(line.startsWith('-# '))result.push({type:'secondary',children:inlineTokens(line.slice(3))});
  else if(line.startsWith('> '))result.push({type:'quote',children:inlineTokens(line.slice(2))});
  else result.push({type:'paragraph',children:inlineTokens(line)});
 }return result;
}

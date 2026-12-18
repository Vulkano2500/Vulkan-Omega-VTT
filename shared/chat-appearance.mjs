import palette from './chat-colors.json' with {type:'json'};
const allowed=new Set(palette.players.map(color=>color.value));
export function chatAppearance(message,viewerId,gmId,members=[]){
 const isGm=typeof message.authorIsGm==='boolean'?message.authorIsGm:message.authorId===gmId;
 const selected=message.authorColor??members.find(member=>member.id===message.authorId)?.chatColor;
 const color=isGm?palette.gm:allowed.has(selected)?selected:'#8e9eaa';
 return {color,glow:isGm||(message.authorId===viewerId&&allowed.has(selected))};
}

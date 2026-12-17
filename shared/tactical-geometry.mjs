export const DRAW_COLORS=['#ef6547','#f4cf86','#70b4fa','#75dca6','#bc92ff','#f4eee6'];
export function distance(a,b,gridSize,meters){return Math.hypot(b.x-a.x,b.y-a.y)/gridSize*meters;}
export function inBounds(p,width,height){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=width&&p.y<=height;}
export function snapPoint(p,size,type='square'){
 if(type==='square')return {x:(Math.floor(p.x/size)+.5)*size,y:(Math.floor(p.y/size)+.5)*size};
 const radius=size/Math.sqrt(3),q=(Math.sqrt(3)/3*p.x-p.y/3)/radius,r=2*p.y/3/radius;
 let x=Math.round(q),z=Math.round(r),y=Math.round(-q-r);const dx=Math.abs(x-q),dy=Math.abs(y+q+r),dz=Math.abs(z-r);
 if(dx>dy&&dx>dz)x=-y-z;else if(dy>dz)y=-x-z;else z=-x-y;
 return {x:radius*Math.sqrt(3)*(x+z/2),y:radius*1.5*z};
}
export function shapePath(type,points,angle=60){
 const a=points[0],b=points.at(-1);if(!a||!b)return '';
 if(type==='freehand'||type==='reveal'||type==='cover')return points.map((p,i)=>`${i?'L':'M'}${p.x},${p.y}`).join(' ');
 const dx=b.x-a.x,dy=b.y-a.y,r=Math.hypot(dx,dy);
 if(type==='circle')return `M${a.x-r},${a.y}a${r},${r} 0 1,0 ${2*r},0a${r},${r} 0 1,0 ${-2*r},0`;
 if(type==='rectangle')return `M${a.x},${a.y}H${b.x}V${b.y}H${a.x}Z`;
 if(type==='square'){const side=Math.max(Math.abs(dx),Math.abs(dy));return `M${a.x},${a.y}h${Math.sign(dx||1)*side}v${Math.sign(dy||1)*side}h${-Math.sign(dx||1)*side}Z`;}
 if(type==='triangle')return `M${(a.x+b.x)/2},${a.y}L${b.x},${b.y}L${a.x},${b.y}Z`;
 if(type==='cone'){const theta=Math.atan2(dy,dx),half=angle*Math.PI/360;return `M${a.x},${a.y}L${a.x+r*Math.cos(theta-half)},${a.y+r*Math.sin(theta-half)}A${r},${r} 0 0,1 ${a.x+r*Math.cos(theta+half)},${a.y+r*Math.sin(theta+half)}Z`;}
 return `M${a.x},${a.y}L${b.x},${b.y}`;
}
export function classFrame(value=''){
 const text=value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const key=['guerrero','brujo','barbaro','paladin','bardo','druida','explorador','mago','picaro','hechicero','clerigo','monje'].find(name=>new RegExp(`\\b${name}\\b`).test(text));
 return `/class-frames/${key||'neutral'}.png`;
}

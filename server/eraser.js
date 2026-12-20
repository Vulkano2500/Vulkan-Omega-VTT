const {HttpError}=require('./security');
function distance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=dx||dy?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy))):0;return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
function cross(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function segmentDistance(a,b,c,d){const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);if(x*y<0&&z*w<0)return 0;return Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b));}
function inside(p,polygon){let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;}
function hits(mark,points,width){const p=mark.points||[];if(!p.length)return false;const radius=width/2+(mark.width||0)/2,path=points.length===1?[points[0],points[0]]:points;
 let polygon=null,segments=[];
 if(mark.type==='circle'){const r=Math.hypot(p.at(-1).x-p[0].x,p.at(-1).y-p[0].y);return path.some((a,i)=>i&&distance(p[0],path[i-1],a)<=r+radius);}
 if(['rectangle','square'].includes(mark.type)){let dx=p.at(-1).x-p[0].x,dy=p.at(-1).y-p[0].y;if(mark.type==='square'){const size=Math.max(Math.abs(dx),Math.abs(dy));dx=Math.sign(dx||1)*size;dy=Math.sign(dy||1)*size;}polygon=[p[0],{x:p[0].x+dx,y:p[0].y},{x:p[0].x+dx,y:p[0].y+dy},{x:p[0].x,y:p[0].y+dy}];}
 else if(mark.type==='triangle')polygon=[{x:(p[0].x+p.at(-1).x)/2,y:p[0].y},{x:p.at(-1).x,y:p.at(-1).y},{x:p[0].x,y:p.at(-1).y}];
 else if(mark.type==='cone'){const end=p.at(-1),r=Math.hypot(end.x-p[0].x,end.y-p[0].y),angle=Math.atan2(end.y-p[0].y,end.x-p[0].x),half=(mark.angle||60)*Math.PI/360;polygon=[p[0],...Array.from({length:25},(_,i)=>({x:p[0].x+r*Math.cos(angle-half+i*2*half/24),y:p[0].y+r*Math.sin(angle-half+i*2*half/24)}))];}
 if(polygon){if(path.some(point=>inside(point,polygon)))return true;segments=polygon.map((a,i)=>[a,polygon[(i+1)%polygon.length]]);}else segments=p.slice(1).map((b,i)=>[p[i],b]);
 return path.some((b,i)=>i&&segments.some(([c,d])=>segmentDistance(path[i-1],b,c,d)<=radius));
}
function install({route,campaign,scene,editable,touch}){route('post','/campaigns/:id/tactical/erase',async(db,actor,req)=>{const c=await campaign(db,actor,req.params.id,true,true),b=req.body;require('./game-rules').exact(b,['sceneId','points','width']);const s=await scene(db,c,actor,b.sceneId);await editable(db,c,actor,s);if(!Number.isFinite(b.width)||b.width<1||b.width>512||!Array.isArray(b.points)||!b.points.length||b.points.length>512||b.points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>s.width||p.y>s.height))throw new HttpError(400,'Pincel de borrado no válido.');const marks=(await db.query("SELECT id,data FROM vulkan_game.tactical_marks WHERE scene_id=$1 AND kind='draw'",[s.id])).rows,ids=marks.filter(m=>hits(m.data,b.points,b.width)).map(m=>m.id);if(ids.length){await db.query('DELETE FROM vulkan_game.tactical_marks WHERE scene_id=$1 AND id=ANY($2::uuid[])',[s.id,ids]);await touch(db,s.id);}return {ok:true,id:s.id};});}
module.exports={hits,segmentDistance,install};

export function zoomAt(camera,factor,anchor){
 const scale=Math.min(4,Math.max(.05,camera.scale*factor));
 return {scale,x:anchor.x-(anchor.x-camera.x)*scale/camera.scale,y:anchor.y-(anchor.y-camera.y)*scale/camera.scale};
}
export function panFrom(camera,start,current){return {scale:camera.scale,x:camera.x+current.x-start.x,y:camera.y+current.y-start.y};}
export function wheelFactor(deltaY,mode,height){const pixels=deltaY*(mode===1?16:mode===2?height:1);return Math.exp(-Math.max(-500,Math.min(500,pixels))*.0015);}

export function pointerMode(tool,hasToken,canMove,button,space){
 if(button===1||button===2||space)return 'pan';
 if(tool!=='pan')return tool;
 return hasToken?(canMove?'token':'select'):'pan';
}
export function tokenDragPoint(token,start,current,scene){
 return {x:Math.max(0,Math.min(scene.width,token.x+current.x-start.x)),y:Math.max(0,Math.min(scene.height,token.y+current.y-start.y))};
}

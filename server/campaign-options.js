const {HttpError}=require('./security');
const defaults=require('../shared/campaign-options.json');
function campaignOptions(body,current={ruleset:defaults.rulesets[0].id,player_capacity:defaults.defaultCapacity,card_color:defaults.defaultColor}){
 const ruleset=Object.hasOwn(body,'ruleset')?body.ruleset:current.ruleset;
 const playerCapacity=Object.hasOwn(body,'playerCapacity')?body.playerCapacity:current.player_capacity;
 const cardColor=Object.hasOwn(body,'cardColor')?body.cardColor:current.card_color;
 if(!defaults.rulesets.some(item=>item.id===ruleset))throw new HttpError(400,'Reglas no disponibles. Selecciona D&D 5E 2014.');
 if(!Number.isInteger(playerCapacity)||playerCapacity<1||playerCapacity>8)throw new HttpError(400,'La capacidad debe ser de 1 a 8 jugadores, sin contar al GM.');
 if(typeof cardColor!=='string'||!/^#[0-9a-f]{6}$/i.test(cardColor))throw new HttpError(400,'El color debe tener el formato #RRGGBB.');
 return {ruleset,playerCapacity,cardColor:cardColor.toLowerCase()};
}
async function playerCount(db,id){return (await db.query('SELECT count(*)::int AS count FROM vulkan_game.members m JOIN vulkan_game.campaigns c ON c.id=m.campaign_id WHERE c.id=$1 AND m.user_id<>c.gm_id',[id])).rows[0].count;}
async function assertCapacity(db,c){if(await playerCount(db,c.id)>=c.player_capacity)throw new HttpError(409,'La campaña ha alcanzado su capacidad de jugadores. El GM debe liberar una plaza o ampliar el límite.');}
module.exports={campaignOptions,playerCount,assertCapacity};

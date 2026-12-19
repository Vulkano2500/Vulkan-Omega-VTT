const test=require('node:test'),assert=require('node:assert/strict');
test('historial: títulos, duración en horas y minutos y asistencia incompleta',async()=>{
 const {sessionTitle,sessionDuration,sessionPlayers}=await import('../shared/session-history.mjs');
 assert.equal(sessionTitle({number:2,title:' '}),'Sesión 2');assert.equal(sessionTitle({number:2,title:'La torre'}),'La torre');
 const started_at='2026-12-19T10:00:00Z';assert.equal(sessionDuration({started_at,ended_at:'2026-12-19T12:09:59Z'}),'2:09');assert.equal(sessionDuration({started_at,ended_at:started_at}),'0:00');assert.equal(sessionDuration({started_at,ended_at:'2026-12-18T10:00:00Z'}),'—');
 assert.equal(sessionPlayers({attendance_complete:true,players_attended:3,registered_players:5}),'3/5');assert.equal(sessionPlayers({attendance_complete:true,players_attended:0,registered_players:5}),'0/5');assert.equal(sessionPlayers({attendance_complete:false,players_attended:0,registered_players:null}),'—/—');assert.equal(sessionPlayers({attendance_complete:false,players_attended:2,registered_players:5}),'≥2/5');
});

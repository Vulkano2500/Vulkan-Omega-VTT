const test=require('node:test');const assert=require('node:assert/strict');const {parseDice,rollDice}=require('../server/dice');
test('fórmula, desglose, signo y total se calculan en servidor',()=>{
 const result=rollDice('1d20 +3',()=>14);assert.equal(result.total,17);assert.equal(result.formula,'1d20+3');assert.deepEqual(result.terms[0].rolls,[14]);
 assert.equal(rollDice('2d6-2',()=>4).total,6);
});
test('ventaja y desventaja conservan todos los resultados',()=>{
 let rolls=[4,18];const high=rollDice('2d20kh1',()=>rolls.shift());assert.equal(high.total,18);assert.deepEqual(high.terms[0].kept,[1]);
 rolls=[4,18];assert.equal(rollDice('2d20kl1',()=>rolls.shift()).total,4);
});
test('rechaza código, fórmulas ambiguas y cantidades desproporcionadas',()=>{
 for(const value of ['1d20;process.exit()','101d6','1d1','1d1001','1d6+-2','1d61d6','2d20kh3','2d20kl0','1/0','1d6+'.repeat(50),''])assert.throws(()=>parseDice(value));
 assert.throws(()=>parseDice('50d6+51d6'));
});

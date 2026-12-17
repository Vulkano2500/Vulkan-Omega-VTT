const test=require('node:test'),assert=require('node:assert/strict');const format=import('../shared/chat-format.mjs');
test('admite formato sin interpretar HTML ni enlaces activos peligrosos',async()=>{
 const {inlineTokens,safeLink}=await format;
 const tokens=inlineTokens('**Fuego** _vivo_ __marca__ ~~antes~~ ||secreto|| `1d20`');
 for(const type of ['strong','em','underline','strike','spoiler','code'])assert.ok(tokens.some(t=>t.type===type));
 assert.equal(safeLink('javascript:alert(1)'),null);assert.equal(safeLink('data:text/html,x'),null);
 assert.equal(inlineTokens('<img src=x onerror=alert(1)>')[0].type,'text');
 assert.equal(inlineTokens('[sitio](https://example.com)')[0].type,'link');
 assert.equal(inlineTokens('___cursiva subrayada___')[0].type,'underlineitalic');
 assert.equal(inlineTokens('![imagen](https://example.com/a.png)').some(t=>t.type==='image'),false);
});
test('conserva títulos, citas, listas y bloques como texto seguro',async()=>{
 const {chatBlocks}=await format;const blocks=chatBlocks('# Lugar\n> Una cita\n- Uno\n- Dos\n```js\n<script>alert(1)</script>\n```');
 assert.equal(blocks[0].type,'heading');assert.equal(blocks[1].type,'quote');assert.equal(blocks[2].items.length,2);
 assert.equal(blocks[3].value,'<script>alert(1)</script>');
});

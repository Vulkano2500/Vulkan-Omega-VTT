const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, statSync } = require('node:fs');
const path = require('node:path');

test('los estilos obligatorios de la aplicación existen y están en la entrada de Vite', () => {
  const entry = path.resolve(__dirname,'../src/access.js');
  const source = readFileSync(entry,'utf8');
  const imports = [...source.matchAll(/^import ['"](.+\.css)['"];?$/gm)].map(match=>match[1]);
  for (const required of ['./styles/variables.css','./styles/access.css','./styles/workspace.css','./styles/desktop.css','./styles/creator.css','./styles/encounters.css','./styles/loading.css','./styles/narrative.css','./styles/immersive.css','./styles/campaigns.css','./styles/npcs.css','./styles/cards-and-controls.css','./styles/tactical.css']) {
    assert.ok(imports.includes(required),`Falta la dependencia de estilos ${required}.`);
    const file = path.resolve(path.dirname(entry),required);
    assert.ok(statSync(file).isFile(),`Falta ${required}; no publicar una copia parcial.`);
    assert.ok(readFileSync(file,'utf8').trim().length>0,`El archivo ${required} está vacío.`);
  }
});

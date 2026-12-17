import {enhanceCheckboxes} from './checkboxes.js';
import { serializeSpells, parseSpells } from '../shared/creator-model.mjs';

export function attachSpellRows(parent, names, flags, { rows = 8, level = 1 } = {}) {
  names.closest('.sheet-field').hidden = true;
  flags.closest('.sheet-field').hidden = true;
  const initial = parseSpells(names.value,flags.value);
  const items = [];
  const list = document.createElement('div'); list.className = 'spell-rows'; parent.append(list);
  function sync() {
    const value = serializeSpells(items.map(({name,prepared}) => ({ name:name.value,prepared:prepared.checked })));
    names.value = value.names; flags.value = value.prepared;
    for (const item of items) item.name.required = item.prepared.checked;
    names.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function addRow(value = { name:'',prepared:false }) {
    const row = document.createElement('div'); row.className = 'spell-row';
    const prepared = document.createElement('input'); prepared.type = 'checkbox'; prepared.checked = value.prepared;
    prepared.setAttribute('aria-label',`Preparado: conjuro ${items.length+1} de nivel ${level}`);
    const name = document.createElement('input'); name.type = 'text'; name.value = value.name; name.maxLength = 240; name.required = value.prepared;
    name.setAttribute('aria-label',`Nombre del conjuro ${items.length+1} de nivel ${level}`);
    name.disabled = prepared.disabled = names.disabled;
    prepared.addEventListener('change',sync); name.addEventListener('input',sync);
    const mark = document.createElement('label'); mark.className = 'spell-prepared'; mark.title = 'Marcar como preparado'; mark.append(prepared);
    row.append(mark,name);enhanceCheckboxes(row); list.append(row); items.push({name,prepared});
  }
  for (let index=0;index<Math.max(rows,initial.length);index++) addRow(initial[index]);
  const add = document.createElement('button'); add.type = 'button'; add.className = 'text-button'; add.textContent = 'Añadir conjuro';
  add.disabled = names.disabled || items.length >= 24;
  add.addEventListener('click',() => { if (items.length >= 24) return; addRow(); items.at(-1).name.focus(); add.disabled = items.length >= 24; });
  parent.append(add);
}

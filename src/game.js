import fields from '../shared/sheet.json';

const STRUCTURAL = ['race', 'class_level', 'level'];
const labels = Object.fromEntries(fields.map(([, key, label]) => [key, label]));
const stateNames = { pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada', cancelled: 'Cancelada' };
const requestNames = { join: 'Incorporación', structure: 'Raza, clase o nivel', withdraw: 'Retirada' };
const date = value => new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}
function button(text, action, className = 'secondary') {
  const result = node('button', text, className);
  result.type = 'button';
  result.addEventListener('click', () => action(result));
  return result;
}
function paragraph(parent, text, className = 'muted') { parent.append(node('p', text, className)); }
function card(parent, title) { const box = node('section', undefined, 'glass'); if (title) box.append(node('h3', title)); parent.append(box); return box; }
function actions(parent) { const group = node('div', undefined, 'actions'); parent.append(group); return group; }
function input(parent, label, { type = 'text', value = '', max = 100, required = false, disabled = false } = {}) {
  const box = node('div', undefined, 'sheet-field');
  const wrapper = node('label', label);
  const control = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') control.type = type;
  if (type === 'checkbox') { control.checked = Boolean(value); wrapper.className = 'check'; }
  else { control.value = value; control.maxLength = max; }
  control.required = required; control.disabled = disabled;
  wrapper.append(control); box.append(wrapper); parent.append(box);
  return control;
}
function select(parent, label, options) {
  const wrapper = node('label', label); const control = node('select');
  for (const [value, title] of options) { const option = node('option', title); option.value = value; control.append(option); }
  wrapper.append(control); parent.append(wrapper); return control;
}
function submit(form, text) { const result = node('button', text, 'primary'); result.type = 'submit'; actions(form).append(result); return result; }
function diffTable(parent, rows) {
  const wrap = node('div', undefined, 'review-scroll'); const table = node('table', undefined, 'review-diff');
  const head = node('tr'); for (const name of ['Campo', 'Actual', 'Propuesto']) head.append(node('th', name));
  const header = node('thead'); header.append(head); table.append(header);
  const body = node('tbody');
  for (const [label, current, proposed] of rows) { const tr = node('tr'); for (const value of [label, current, proposed]) tr.append(node('td', String(value ?? '—'))); body.append(tr); }
  table.append(body); wrap.append(table); parent.append(wrap);
}

export function createWorkspace({ api, expired }) {
  const root = document.getElementById('workspace');
  let user; let generation = 0; let view = { type: 'campaigns' }; let home;
  let dirty = false; let loading = false; let pending = null; let checking = false;
  const dirtyForms = new Set();
  let nav; let content; let feedback; let retry; let activeCampaign; let activeCharacter;
  function tell(text) { if (feedback) feedback.textContent = text; }
  function reset() {
    generation++; user = null; home = null; pending = null; dirty = false; loading = false;
    dirtyForms.clear();
    activeCampaign = null; activeCharacter = null;
    root.replaceChildren();
  }
  async function fail(error) {
    if (error.status === 401) { await expired(error); return; }
    tell(error.name === 'TypeError' || error.name === 'TimeoutError' ? 'Sin conexión. El contenido no está confirmado.' : error.message);
  }
  function unsaved() { return !dirty || window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos y abrir otra vista?'); }
  function navigate(next) {
    if (pending) { tell('Primero comprueba la operación pendiente con Reintentar.'); return; }
    if (!unsaved()) return;
    dirty = false; view = next; void load();
  }
  async function mutate(path, body, done, trigger) {
    if (pending) { tell('Comprueba primero la operación pendiente.'); return; }
    const sourceForm = trigger?.closest('form');
    if ([...dirtyForms].some(form => form !== sourceForm) && !window.confirm('Otros formularios tienen cambios sin guardar. ¿Descartarlos al continuar con esta acción?')) return;
    pending = { path, body, id: crypto.randomUUID(), done, trigger };
    await runMutation();
  }
  async function runMutation() {
    if (!pending || pending.running) return;
    const operation = pending; const current = generation;
    operation.running = true;
    if (operation.trigger) operation.trigger.disabled = true;
    retry.hidden = true; tell('Guardando…');
    try {
      const result = await api(`/game${operation.path}`, operation.body, operation.id);
      if (current !== generation) return;
      pending = null; dirty = false; dirtyForms.clear(); tell('Guardado.');
      await operation.done(result);
    } catch (error) {
      if (current !== generation) return;
      if (error.status && error.status < 500) {
        pending = null;
        await fail(error);
      } else {
        tell('No se pudo confirmar el resultado. Conserva esta vista y pulsa Reintentar; no se repetirá el cambio si ya fue guardado.');
        retry.hidden = false;
      }
    } finally {
      operation.running = false;
      if (operation.trigger) operation.trigger.disabled = false;
    }
  }
  function bind(form, path, values, done = () => load()) {
    const trigger = form.querySelector('button[type=submit]');
    form.addEventListener('submit', event => {
      event.preventDefault();
      try { void mutate(typeof path === 'function' ? path() : path, values(), done, trigger); }
      catch (error) { tell(error.message); }
    });
  }
  function confirmation(text, path, body, done = () => load()) {
    return trigger => { if (window.confirm(text)) void mutate(path, body, done, trigger); };
  }
  function heading(title, subtitle) {
    const header = node('div', undefined, 'section-heading'); const text = node('div');
    text.append(node('h2', title)); if (subtitle) paragraph(text, subtitle);
    header.append(text, button('Actualizar', () => { if (pending) return tell('Reintenta la operación pendiente antes de actualizar.'); if (unsaved()) { dirty = false; void load(); } }));
    content.append(header);
  }
  function empty(parent, text) { paragraph(parent, text, 'empty'); }
  function build() {
    root.replaceChildren();
    nav = node('nav', undefined, 'workspace-nav'); nav.setAttribute('aria-label', 'Áreas de Vulkan');
    for (const [type, label] of [['campaigns','Mesas'],['characters','Personajes'],['account','Cuenta']]) {
      const item = button(label, () => navigate({ type })); item.dataset.tab = type; nav.append(item);
    }
    feedback = node('p', '', 'workspace-message'); feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite');
    retry = button('Reintentar la misma operación', () => void runMutation()); retry.hidden = true;
    content = node('div', undefined, 'workspace-content');
    content.addEventListener('input', event => { dirty = true; const form = event.target.closest('form'); if (form) dirtyForms.add(form); tell('Cambios sin guardar.'); });
    root.append(nav, feedback, retry, content);
  }
  async function load() {
    const current = ++generation;
    if (!user) return;
    loading = true;
    content.inert = true;
    for (const item of nav.children) {
      const tab = view.type === 'campaign' ? 'campaigns' : view.type === 'character' ? 'characters' : view.type;
      if (item.dataset.tab === tab) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    }
    document.getElementById('admin-panel').hidden = !(view.type === 'account' && user.role === 'admin');
    tell('Cargando…');
    try {
      const latest = await api('/game/home');
      if (current !== generation) return;
      home = latest;
      let data;
      if (view.type === 'campaign') data = await api(`/game/campaigns/${view.id}`);
      if (view.type === 'character') data = await api(`/game/characters/${view.id}`);
      if (current !== generation) return;
      content.replaceChildren(); dirtyForms.clear(); activeCampaign = null; activeCharacter = null;
      if (view.type === 'campaigns') renderCampaigns();
      else if (view.type === 'characters') renderCharacters();
      else if (view.type === 'campaign') { activeCampaign = data.campaign; renderCampaign(data); }
      else if (view.type === 'character') { activeCharacter = data; await renderCharacter(data, current); }
      else { heading('Cuenta', 'Tus credenciales y tu acceso se conservan entre sesiones.'); if (user.role !== 'admin') paragraph(content, 'Para recuperar tu contraseña, contacta al administrador.'); }
      if (current === generation) { tell('Actualizado.'); dirty = false; }
    } catch (error) {
      if (current !== generation) return;
      if (error.status === 404 || error.status === 403) {
        content.replaceChildren(); activeCampaign = null; activeCharacter = null;
        tell('El contenido ya no está disponible para tu cuenta.');
      } else await fail(error);
    } finally { if (current === generation) { loading = false; content.inert = false; } }
  }
  function renderCampaigns() {
    heading('Tus mesas', 'Prepara tu campaña y reúne al grupo.');
    if (home.invitations.length) {
      const box = card(content, 'Invitaciones recibidas');
      for (const i of home.invitations) {
        const entry = card(box, i.name); paragraph(entry, `GM: ${i.gm} · Vence ${date(i.expires_at)}`); paragraph(entry, i.description, 'description');
        const group = actions(entry);
        if (!i.archived) group.append(button('Aceptar', trigger => void mutate(`/invitations/${i.id}/respond`, { accept: true }, () => load(), trigger), 'primary'));
        group.append(button('Rechazar', trigger => void mutate(`/invitations/${i.id}/respond`, { accept: false }, () => load(), trigger)));
      }
    }
    const grid = node('div', undefined, 'card-grid'); content.append(grid);
    for (const c of home.campaigns) {
      const box = card(grid, c.name); paragraph(box, `${c.is_gm ? 'GM' : 'Jugador'} · ${c.archived ? 'Archivada · solo consulta' : 'Activa'}`);
      paragraph(box, c.description, 'description'); actions(box).append(button('Abrir campaña', () => navigate({ type: 'campaign', id: c.id })));
    }
    if (!home.campaigns.length) empty(grid, 'Todavía no tienes campañas. Crea una o acepta la invitación de tu GM.');
    const create = card(content, 'Enciende una nueva historia'); const form = node('form');
    const name = input(form, 'Nombre de la campaña', { required: true });
    const description = input(form, 'Descripción para los participantes', { type: 'textarea', max: 4000 });
    submit(form, 'Crear campaña como GM'); create.append(form);
    bind(form, '/campaigns', () => ({ name: name.value, description: description.value }), result => { view = { type: 'campaign', id: result.id }; return load(); });
  }
  function renderCharacters() {
    heading('Mis personajes', 'Tus fichas permanecen contigo, incluso al abandonar una mesa.');
    const grid = node('div', undefined, 'card-grid'); content.append(grid);
    for (const ch of home.characters) {
      const box = card(grid); box.classList.add('character-card'); box.append(node('div', ch.name.slice(0,1).toUpperCase(), 'character-mark'), node('h3', ch.name));
      paragraph(box, `${ch.class_level || 'Clase por definir'} · Nivel ${ch.level}`);
      paragraph(box, ch.campaign_name ? `${ch.campaign_name}${ch.archived ? ' · Archivada' : ''}` : 'Sin campaña');
      actions(box).append(button('Abrir ficha', () => navigate({ type: 'character', id: ch.id })));
    }
    if (!home.characters.length) empty(grid, 'Tu próxima historia empieza con un personaje.');
    const box = card(content, 'Crear personaje'); const form = node('form');
    const name = input(form, 'Nombre', { required: true, max: 80 });
    submit(form, 'Crear ficha D&D 5e 2014'); box.append(form);
    bind(form, '/characters', () => ({ sheet: { char_name: name.value }, description: '' }), result => { view = { type: 'character', id: result.id }; return load(); });
  }
  function renderCampaign(data) {
    const c = data.campaign;
    heading(c.name, `${c.isGm ? 'Diriges esta campaña' : 'Participas como jugador'} · ${c.archived ? 'Archivada: solo consulta' : 'Preparación'}`);
    paragraph(content, c.description, 'description');
    if (c.pendingGmId === user.id) {
      const box = card(content, 'Te han propuesto dirigir esta campaña');
      const group = actions(box);
      for (const accept of [true, false]) group.append(button(accept ? 'Aceptar dirección' : 'Rechazar', trigger => void mutate(`/campaigns/${c.id}/transfer/respond`, { version: c.version, accept }, () => load(), trigger)));
    }
    const participants = card(content, 'Participantes'); const list = node('ul', undefined, 'compact-list'); participants.append(list);
    for (const member of data.members) {
      const li = node('li', `${member.username} · ${member.is_gm ? 'GM' : 'Jugador'}`);
      if (c.isGm && !c.archived && !member.is_gm) actions(li).append(button('Retirar de la campaña', confirmation(`¿Retirar a ${member.username}? Conservará sus personajes y perderá el acceso a esta mesa.`, `/campaigns/${c.id}/remove`, { userId: member.id }), 'secondary danger'));
      list.append(li);
    }
    if (!c.isGm) actions(participants).append(button('Abandonar campaña', confirmation('¿Abandonar la campaña? Tus personajes conservarán sus datos y quedarán sin vínculo.', `/campaigns/${c.id}/leave`, {}, () => { view = { type: 'campaigns' }; return load(); }), 'secondary danger'));
    const roster = card(content, c.isGm ? 'Fichas incorporadas' : 'Tus fichas en esta campaña');
    if (!data.roster.length) paragraph(roster, 'No hay fichas incorporadas que puedas consultar.');
    for (const ch of data.roster) actions(roster).append(button(ch.name, () => navigate({ type: 'character', id: ch.id })));
    const shared = card(content, 'Personajes compartidos');
    shared.dataset.shared = '';
    paragraph(shared, 'Cada propietario decide compartir su retrato y descripción. La consulta no da acceso a su ficha ni permite copiarla.');
    const grid = node('div', undefined, 'card-grid'); shared.append(grid);
    for (const ch of data.shared) { const box = card(grid, `Compartido por ${ch.owner}`); box.append(node('div', 'V', 'character-mark')); paragraph(box, ch.description || 'Sin descripción.', 'description'); }
    if (!data.shared.length) empty(grid, 'Nadie ha compartido todavía su personaje.');
    renderRequests(data.requests, c);
    if (c.isGm) renderCampaignManagement(data);
  }
  function renderCampaignManagement({ campaign: c, members, invitations }) {
    if (!c.archived) {
      const box = card(content, 'Invitar a una cuenta de Vulkan'); const form = node('form');
      const name = input(form, 'Usuario exacto de tu amigo', { required: true, max: 32 });
      paragraph(form, 'La invitación aparecerá en sus Mesas y tendrá siete días de vigencia. Aceptarla no incorpora personajes.', 'note');
      submit(form, 'Enviar invitación de campaña'); box.append(form); bind(form, `/campaigns/${c.id}/invite`, () => ({ username: name.value }));
    }
    const invitationBox = card(content, 'Invitaciones de campaña');
    for (const i of invitations) {
      const item = node('p', `${i.username} · ${i.state === 'pending' ? i.expired ? 'Vencida' : 'Pendiente' : i.state === 'accepted' ? 'Aceptada' : i.state === 'declined' ? 'Rechazada' : 'Cancelada'} · ${date(i.expires_at)}`);
      invitationBox.append(item);
      if (i.state === 'pending' && !i.expired) actions(invitationBox).append(button(`Cancelar invitación de ${i.username}`, trigger => void mutate(`/campaigns/${c.id}/invitations/${i.id}/cancel`, {}, () => load(), trigger)));
    }
    if (!invitations.length) paragraph(invitationBox, 'No hay invitaciones.');
    const manage = card(content, 'Cuidar la campaña'); const form = node('form');
    const name = input(form, 'Nombre', { value: c.name, required: true, disabled: c.archived });
    const description = input(form, 'Descripción', { type: 'textarea', value: c.description, max: 4000, disabled: c.archived });
    if (!c.archived) { submit(form, 'Guardar campaña'); bind(form, `/campaigns/${c.id}/update`, () => ({ version: c.version, name: name.value, description: description.value, archived: false })); }
    manage.append(form);
    actions(manage).append(button(c.archived ? 'Reactivar campaña' : 'Archivar campaña', confirmation(c.archived ? '¿Reactivar la campaña?' : '¿Archivar la campaña? Se conservarán los datos y solo se permitirá consulta.', `/campaigns/${c.id}/update`, { version: c.version, name: c.name, description: c.description, archived: !c.archived })));
    if (!c.archived) {
      const transfer = node('form'); const eligible = members.filter(m => !m.is_gm);
      const target = select(transfer, 'Proponer nuevo GM', [['','Selecciona un participante'], ...eligible.map(m => [m.id, m.username])]); target.required = true;
      submit(transfer, 'Proponer transferencia'); manage.append(transfer);
      bind(transfer, `/campaigns/${c.id}/transfer`, () => ({ version: c.version, userId: target.value }));
      paragraph(manage, 'Seguirás siendo GM hasta que acepte. Después podrás abandonar como jugador.', 'note');
      if (c.pendingGmId) actions(manage).append(button('Cancelar propuesta de dirección', trigger => void mutate(`/campaigns/${c.id}/transfer`, { version: c.version, userId: null }, () => load(), trigger)));
    }
  }
  function renderRequests(requests, c) {
    const box = card(content, 'Solicitudes y decisiones');
    if (!requests.length) paragraph(box, 'No hay revisiones.');
    for (const request of requests) {
      const entry = card(box, `${requestNames[request.kind]} · ${request.owner_name}`);
      paragraph(entry, `${stateNames[request.state]} · ${date(request.created_at)}`);
      if (request.reason) paragraph(entry, request.reason, 'description');
      if (request.state !== 'pending' || !c.isGm) continue;
      if (request.kind === 'join') {
        paragraph(entry, request.payload.description, 'description');
        const details = node('details'); details.append(node('summary', 'Revisar la versión presentada'));
        const list = node('dl');
        for (const [, key, label] of fields) { list.append(node('dt', label), node('dd', String(request.payload.sheet[key] ?? ''))); }
        details.append(list); entry.append(details);
      } else if (request.kind === 'structure') {
        // Se obtiene la ficha vigente solo por una consulta autorizada y expresa.
        actions(entry).append(button('Comparar con la ficha actual', async trigger => {
          trigger.disabled = true; const current = generation;
          try {
            const ch = await api(`/game/characters/${request.character_id}`);
            if (current !== generation) return;
            diffTable(entry, Object.entries(request.payload).map(([key,value]) => [labels[key], ch.sheet[key], value]));
          } catch (error) { await fail(error); trigger.disabled = false; }
        }));
      }
      if (c.archived && request.kind !== 'withdraw') { paragraph(entry, 'Reactiva la campaña antes de resolver esta revisión.'); continue; }
      const form = node('form'); const reason = input(form, 'Motivo de la decisión (obligatorio al rechazar)', { type: 'textarea', max: 1000 });
      const group = actions(form);
      group.append(button('Aprobar', trigger => { if (window.confirm('¿Aprobar esta solicitud? Se conservarán los recursos actuales de la ficha.')) void mutate(`/requests/${request.id}/resolve`, { approve: true, reason: reason.value }, () => load(), trigger); }, 'primary'));
      group.append(button('Rechazar', trigger => { if (!reason.value.trim()) return tell('Escribe el motivo del rechazo.'); void mutate(`/requests/${request.id}/resolve`, { approve: false, reason: reason.value }, () => load(), trigger); }));
      entry.append(form);
    }
  }
  async function renderCharacter(ch, currentGeneration) {
    heading(ch.sheet.char_name, `${ch.isOwner ? 'Tu personaje' : 'Ficha de campaña · acceso del GM'}${ch.campaign ? ' · ' + ch.campaign.name : ' · Sin campaña'}`);
    if (ch.readOnly) paragraph(content, ch.pending?.kind === 'join' ? 'Incorporación pendiente: cancélala antes de editar y volver a presentar la ficha.' : 'Campaña archivada: consulta de ficha y notas.', 'conflict');
    const ownerNeedsReview = ch.isOwner && ch.campaignId && !ch.campaign?.isGm;
    const box = card(content); const form = node('form'); const controls = new Map();
    const description = input(form, 'Descripción que podrás compartir con tu campaña', { type: 'textarea', value: ch.description, max: 4000, disabled: ch.readOnly });
    const sections = [...new Set(fields.map(f => f[0]))];
    for (const section of sections) {
      const details = node('details'); details.open = ['Identidad','Combate'].includes(section);
      details.append(node('summary', section)); const grid = node('div', undefined, 'field-grid');
      for (const [group,key,label,type,min,max] of fields.filter(f => f[0] === section)) {
        const locked = ch.readOnly || (ownerNeedsReview && STRUCTURAL.includes(key));
        const control = input(grid, label, { type: type === 'boolean' ? 'checkbox' : type, value: ch.sheet[key], max: type === 'number' ? undefined : min, required: key === 'char_name', disabled: locked });
        if (type === 'number') { control.min = min; control.max = max; control.step = 1; }
        if (type === 'textarea') control.closest('.sheet-field').classList.add('wide');
        controls.set(key, { control, type });
      }
      details.append(grid); form.append(details);
    }
    paragraph(form, `Bonificador de competencia: +${2 + Math.floor((ch.sheet.level - 1) / 4)}. Ajustes de recursos e inventario manuales.`, 'note numbers');
    if (!ch.readOnly) {
      submit(form, 'Guardar cambios de ficha');
      bind(form, `/characters/${ch.id}/update`, () => {
        const patch = {};
        for (const [key,{control,type}] of controls) {
          if (control.disabled) continue;
          const value = type === 'boolean' ? control.checked : type === 'number' ? control.valueAsNumber : control.value;
          if (value !== ch.sheet[key]) patch[key] = value;
        }
        return { version: ch.version, patch, ...(description.value !== ch.description ? { description: description.value } : {}) };
      });
    }
    box.append(form);
    if (ch.isOwner) {
      renderOwnerActions(ch, ownerNeedsReview);
      const notes = await api(`/game/characters/${ch.id}/notes`);
      if (currentGeneration !== generation) return;
      activeCharacter.notesVersion = notes.version;
      const privateBox = card(content, 'Notas privadas'); paragraph(privateBox, 'Solo tú puedes leerlas. No se incluyen en la ficha del GM ni en las revisiones.');
      const noteForm = node('form'); const value = input(noteForm, 'Tus notas', { type: 'textarea', value: notes.content, max: 16000, disabled: ch.campaign?.archived });
      if (!ch.campaign?.archived) { submit(noteForm, 'Guardar notas privadas'); bind(noteForm, `/characters/${ch.id}/notes`, () => ({ version: notes.version, content: value.value })); }
      privateBox.append(noteForm);
    }
    const history = card(content, 'Historial de revisiones');
    if (!ch.history.length) paragraph(history, 'Sin revisiones todavía.');
    for (const r of ch.history) paragraph(history, `${requestNames[r.kind]} · ${stateNames[r.state]}${r.reason ? ' · ' + r.reason : ''}`);
  }
  function renderOwnerActions(ch, needsReview) {
    if (ch.pending) {
      const box = card(content, 'Solicitud pendiente'); paragraph(box, requestNames[ch.pending.kind]);
      if (ch.pending.kind === 'structure') diffTable(box, Object.entries(ch.pending.payload).map(([key,value]) => [labels[key], ch.sheet[key], value]));
      actions(box).append(button('Cancelar solicitud', trigger => void mutate(`/requests/${ch.pending.id}/cancel`, {}, () => load(), trigger)));
    } else if (!ch.campaignId) {
      const eligible = home.campaigns.filter(c => !c.archived);
      const box = card(content, 'Presentar a una campaña'); const form = node('form');
      const target = select(form, 'Campaña', [['','Selecciona tu campaña'], ...eligible.map(c => [c.id,c.name])]); target.required = true;
      paragraph(form, 'Se presentará la versión guardada. El GM debe aprobarla antes de incorporarla.', 'note');
      submit(form, 'Solicitar incorporación'); box.append(form);
      bind(form, `/characters/${ch.id}/request`, () => ({ version: ch.version, kind: 'join', campaignId: target.value }));
    } else {
      if (needsReview && !ch.campaign?.archived) {
        const box = card(content, 'Proponer cambios al GM'); const form = node('form'); const values = {};
        for (const key of STRUCTURAL) {
          values[key] = input(form, labels[key], { type: key === 'level' ? 'number' : 'text', value: ch.sheet[key], max: key === 'class_level' ? 120 : 100 });
          if (key === 'level') { values[key].min = 1; values[key].max = 20; values[key].step = 1; }
        }
        submit(form, 'Presentar propuesta'); box.append(form);
        bind(form, `/characters/${ch.id}/request`, () => {
          const patch = {};
          for (const key of STRUCTURAL) { const value = key === 'level' ? values[key].valueAsNumber : values[key].value; if (value !== ch.sheet[key]) patch[key] = value; }
          if (!Object.keys(patch).length) throw new Error('Modifica al menos un campo para presentar la propuesta.');
          return { version: ch.version, kind: 'structure', patch };
        });
      }
      const box = card(content, 'Vínculo de campaña');
      actions(box).append(button('Solicitar retirada del personaje', confirmation('¿Solicitar al GM retirar este personaje? Seguirás en la campaña.', `/characters/${ch.id}/request`, { version: ch.version, kind: 'withdraw' })));
    }
    if (ch.campaignId) {
      const box = card(content, 'Compartir con mi campaña');
      paragraph(box, ch.shared ? 'Tu descripción está disponible para los miembros de esta campaña.' : 'Tu personaje todavía no está publicado en Compartidos.');
      if (ch.shared || !ch.campaign?.archived) actions(box).append(button(ch.shared ? 'Retirar de compartidos' : 'Compartir retrato y descripción', trigger => void mutate(`/characters/${ch.id}/share`, { version: ch.version, shared: !ch.shared }, () => load(), trigger)));
    }
    const duplicateBox = card(content, 'Otra historia, otro personaje'); const duplicate = node('form');
    const name = input(duplicate, 'Nombre de la copia independiente', { value: `${ch.sheet.char_name} (copia)`.slice(0,80), max: 80, required: true });
    paragraph(duplicate, 'La copia conservará tus datos y notas, con identidad nueva, sin campaña ni compartición.', 'note');
    submit(duplicate, 'Duplicar mi personaje'); duplicateBox.append(duplicate);
    bind(duplicate, `/characters/${ch.id}/duplicate`, () => ({ version: ch.version, name: name.value }), result => { view = { type: 'character', id: result.id }; return load(); });
  }
  async function checkAccess() {
    if (!user || document.hidden || checking || loading || (!activeCampaign && !activeCharacter)) return;
    checking = true; const current = generation;
    const query = new URLSearchParams();
    if (activeCampaign) query.set('campaignId', activeCampaign.id);
    if (activeCharacter) query.set('characterId', activeCharacter.id);
    try {
      const result = await api(`/game/access?${query}`);
      if (current !== generation) return;
      if (activeCampaign?.isGm && result.campaign.gmId !== user.id) {
        content.replaceChildren(); dirty = false;
        if (!pending) await load();
        else tell('La dirección de la campaña cambió. Comprueba la operación pendiente antes de actualizar.');
        return;
      }
      const changedCampaign = activeCampaign && (result.campaign.version !== activeCampaign.version || result.campaign.gmId !== activeCampaign.gmId);
      const changedCharacter = activeCharacter && (result.character.version !== activeCharacter.version || result.character.archived !== Boolean(activeCharacter.campaign?.archived)
        || result.character.campaignId !== activeCharacter.campaignId || (activeCharacter.isOwner && result.character.notesVersion !== activeCharacter.notesVersion)
        || (!result.character.isOwner && result.character.gmId !== user.id));
      if (changedCampaign || changedCharacter) {
        if (activeCampaign) {
          // La descripción compartida retirada no permanece visible por tener
          // un borrador de otro formulario. Reconstruir campañas no toca fichas.
          if (!dirty && !pending) await load();
          else {
            const sharedBox = content.querySelector('[data-shared]');
            if (sharedBox) sharedBox.replaceChildren(node('p', 'La biblioteca cambió. Actualiza para consultar el contenido autorizado.'));
            tell('La campaña cambió. Conserva tu borrador y actualiza antes de enviar.');
          }
        } else if (dirty || pending) tell('Hay cambios confirmados en otra sesión. Tu borrador se conserva; Actualizar pide confirmación antes de descartarlo.');
        else await load();
      }
    } catch (error) {
      if (current !== generation) return;
      if (error.status === 403 || error.status === 404) {
        generation++; content.replaceChildren(); activeCharacter = null; activeCampaign = null; dirty = false;
        pending = null; retry.hidden = true;
        tell('El permiso de consulta terminó. El contenido privado se retiró de esta vista.');
      } else await fail(error);
    } finally { checking = false; }
  }
  setInterval(() => void checkAccess(), 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkAccess(); });
  window.addEventListener('online', () => void checkAccess());
  window.addEventListener('beforeunload', event => { if (dirty || pending) { event.preventDefault(); event.returnValue = ''; } });
  return { reset, connect(account) {
    if (user?.id === account.id) return;
    reset(); user = account; view = { type: 'campaigns' }; build(); void load();
  } };
}

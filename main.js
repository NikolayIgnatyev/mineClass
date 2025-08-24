// main.js — вынесенный скрипт из minecraft_item_classifier.html
window.addEventListener('DOMContentLoaded', function(){
  let useCDN = true;
  const cdnSize = 64;

  // Маппинг для нестандартных id (дополняйте по необходимости)
  const idMappings = {
    'minecraft:filled_map': ['map', 'filled_map'],
    'minecraft:chest_boat': ['boat_with_chest', 'chest_boat'],
    'minecraft:acacia_chest_boat': ['acacia_boat_with_chest', 'acacia_chest_boat'],
    'minecraft:birch_chest_boat': ['birch_boat_with_chest', 'birch_chest_boat'],
    'minecraft:jungle_chest_boat': ['jungle_boat_with_chest', 'jungle_chest_boat'],
    'minecraft:dark_oak_chest_boat': ['dark_oak_boat_with_chest', 'dark_oak_chest_boat'],
    'minecraft:mangrove_chest_boat': ['mangrove_boat_with_chest', 'mangrove_chest_boat'],
    'minecraft:spruce_chest_boat': ['spruce_boat_with_chest', 'spruce_chest_boat'],
    'minecraft:bamboo_chest_raft': ['bamboo_raft_with_chest', 'bamboo_chest_raft'],
    // ...добавьте другие нестандартные id по необходимости...
  };

  function getPossibleIconIds(id) {
    let ids = [];
    if (idMappings[id]) {
      ids = idMappings[id];
    } else {
      let clean = id.replace(/^minecraft:/i, '');
      ids = [clean];
      // Варианты: без префикса, с заменой _boat/_chest и т.д.
      if (clean.endsWith('_chest_boat')) ids.push(clean.replace('_chest_boat', '_boat_with_chest'));
      if (clean.endsWith('_boat')) ids.push(clean.replace('_boat', ''));
      if (clean === 'filled_map') ids.push('map');
    }
    return ids;
  }

  function cdnUrlFromId(id){
    // Не меняем, используем только для генерации url
    const clean = (id||'').replace(/^minecraft:/i,'').replace(/ /g,'_').toLowerCase();
    return `https://minecraftitemids.com/item/${cdnSize}/${clean}.png`;
  }
  function mcassetsUrlFromId(id) {
    // mcassets.net использует имена без "minecraft:" и без пробелов
    const clean = (id||'').replace(/^minecraft:/i,'').replace(/ /g,'_').toLowerCase();
    return `https://mcassets.net/2x/item/${clean}.png`;
  }

  function placeholderDataUri(text){
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='42' height='42'><rect width='100%' height='100%' fill='%231a222d'/><text x='50%' y='54%' dominant-baseline='middle' text-anchor='middle' font-family='monospace' font-size='9' fill='%23a3b2c2'>${escapeHtml(text||'?')}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function weightOf(stack){ return stack===16 ? 4 : 1; }
  function fmt(n){ return new Intl.NumberFormat('ru-RU').format(n); }

  // -------------------
  // Исходные данные
  // -------------------
  const rawItemsUrl = './minecraft-items-ru.json'; // теперь используем файл с русскими названиями
  let allItems = [];

  const sampleData = { groups: [ /* пример данных */ ] };
  let state = JSON.parse(JSON.stringify(sampleData));

  const app = document.getElementById('app');
  const search = document.getElementById('search');
  const btnExport = document.getElementById('btnExport');
  const btnImportToggle = document.getElementById('btnImportToggle');
  const btnCDNToggle = document.getElementById('btnCDNToggle');
  const importBox = document.getElementById('importBox');
  const importArea = document.getElementById('importArea');
  const btnImportApply = document.getElementById('btnImportApply');
  const btnImportSample = document.getElementById('btnImportSample');
  const btnOpenModal = document.getElementById('btnOpenModal');

  const itemModal = document.getElementById('itemModal');
  const modalSearch = document.getElementById('modalSearch');
  const modalItemList = document.getElementById('modalItemList');
  const btnModalClose = document.getElementById('btnModalClose');
  const btnAddGroup = document.getElementById('btnAddGroup');
  const btnModalAddSelected = document.getElementById('modalAddSelected');

  let modalSelectedItems = [];

  const groupSelect = document.createElement('select');
  groupSelect.id = 'modalGroupSelect';
  groupSelect.style.marginBottom = '8px';
  function updateGroupOptions() {
    groupSelect.innerHTML = '<option value="">Выберите группу</option>';
    state.groups.forEach(function(g, i) {
      groupSelect.innerHTML += `<option value="${i}">${escapeHtml(g.name)}</option>`;
    });
    // По умолчанию выбрать первую группу, если есть
    if (state.groups.length > 0) {
      groupSelect.selectedIndex = 1;
    }
  }
  // Вставляем select в модалку
  itemModal.insertBefore(groupSelect, modalItemList);
  updateGroupOptions();

  // -------------------
  // Загрузка списка всех предметов
  // -------------------
  fetch(rawItemsUrl)
    .then(res => res.json())
    .then(data => {
      const values = data.items || [];
      allItems = values.map(obj => ({
        id: obj.id,
        ru: obj.ru,
        name: obj.ru || (obj.id.split(':')[1]||obj.id).replace(/_/g,' '),
        stack: 64
      }));
      loadAllItemsFromLS();
    })
    .catch(err => console.error('Ошибка загрузки предметов:', err));

  function computeGlobalStats(data){
    let groups = data.groups.length;
    let items=0, w16=0, w64=0, weight=0;
    data.groups.forEach(function(g){
      g.items.forEach(function(it){
        items++;
        if(it.stack===16) w16++; else w64++;
        weight+=weightOf(it.stack);
      });
    });
    return {groups, items, w16, w64, weight};
  }

  function badgeClassByWeight(w){ if(w<=30) return 'good'; if(w<=45) return 'warn'; return 'bad'; }

  function setImgWithFallback(imgEl, id, name) {
    // Всегда вычислять ссылку на иконку на лету
    imgEl.src = `https://minecraftitemids.com/item/64/${(id||'').replace(/^minecraft:/i,'').replace(/ /g,'_').toLowerCase()}.png`;
    imgEl.onerror = function() {
      imgEl.src = placeholderDataUri(name || id);
    };
  }

  function render(){
    app.innerHTML='';
    const q=search.value.trim().toLowerCase();
    state.groups.forEach(function(group, groupIdx){
      const items = group.items.filter(function(it){
        if(!q) return true;
        return group.name.toLowerCase().includes(q) || (it.name||'').toLowerCase().includes(q) || (it.id||'').toLowerCase().includes(q);
      });
      if(q && items.length===0) return;
      let w=0, c16=0, c64=0;
      items.forEach(function(it){ if(it.stack===16){w+=4;c16++;} else {w+=1;c64++;} });
      const det=document.createElement('details');
      det.className='group';
      det.open=true;
      const hdr=document.createElement('summary');
      hdr.className='group-header';
      // Крестик для удаления группы
      const removeGroupBtn = document.createElement('button');
      removeGroupBtn.textContent = '✕';
      removeGroupBtn.title = 'Удалить группу';
      removeGroupBtn.className = 'remove-group-btn';
      removeGroupBtn.style.marginLeft = '10px';
      removeGroupBtn.style.background = 'none';
      removeGroupBtn.style.border = 'none';
      removeGroupBtn.style.color = '#ff6b6b';
      removeGroupBtn.style.fontSize = '18px';
      removeGroupBtn.style.cursor = 'pointer';
      removeGroupBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        if(confirm('Удалить группу "' + group.name + '"?')) {
          state.groups.splice(groupIdx, 1);
          render();
          updateGroupOptions();
        }
      });
      hdr.innerHTML = `<h2>${escapeHtml(group.name)}</h2><div class="meta"><span class="badge ${badgeClassByWeight(w)}">вес: ${w}/45</span><span class="badge">64×: ${c64}</span><span class="badge">16×: ${c16}</span></div>`;
      hdr.appendChild(removeGroupBtn);
      det.appendChild(hdr);
      const grid=document.createElement('div');
      grid.className='grid';
      items.forEach(function(it){
        const card=document.createElement('div');
        card.className='item';
        const removeBtn=document.createElement('div');
        removeBtn.className='remove';
        removeBtn.textContent='✕';
        removeBtn.title='Удалить предмет';
        removeBtn.addEventListener('click',function(e){ e.stopPropagation(); group.items.splice(group.items.indexOf(it),1); render(); updateGroupOptions(); });
        const img=document.createElement('img');
        img.alt=it.name||it.id;
        if(it.icon) img.src=it.icon; else setImgWithFallback(img,it.id,it.name);
        const name=document.createElement('div');
        name.className='name';
        name.textContent=it.name||it.id;
        const stack=document.createElement('div');
        stack.className='stack';
        stack.textContent=it.stack+'×';
        card.title=`${it.name||it.id} — стек: ${it.stack} (вес ${weightOf(it.stack)})`;
        card.appendChild(removeBtn);
        card.appendChild(img);
        card.appendChild(name);
        card.appendChild(stack);
        grid.appendChild(card);
      });
      det.appendChild(grid);
      app.appendChild(det);
    });
    const s=computeGlobalStats({groups:state.groups});
    document.getElementById('globalStats').innerHTML=`<span class="pill">Групп: <b>${fmt(s.groups)}</b></span><span class="pill">Предметов: <b>${fmt(s.items)}</b></span><span class="pill">64×: <b>${fmt(s.w64)}</b></span><span class="pill">16×: <b>${fmt(s.w16)}</b></span><span class="pill">Суммарный вес: <b class="${badgeClassByWeight(s.weight)}">${fmt(s.weight)}</b> / 45</span>`;
  }

  function renderModalItems(){
    modalItemList.innerHTML='';
    modalSelectedItems=[];
    const q=modalSearch.value.trim().toLowerCase();
    allItems.forEach(function(it){
      if(q && !(it.name||'').toLowerCase().includes(q) && !(it.id||'').toLowerCase().includes(q)) return;
      const div=document.createElement('div');
      div.className='item';
      div.textContent=it.name||it.id;
      div.addEventListener('click',function(){
        if(modalSelectedItems.includes(it)){
          modalSelectedItems.splice(modalSelectedItems.indexOf(it),1);
          div.classList.remove('selected');
        } else {
          modalSelectedItems.push(it);
          div.classList.add('selected');
        }
      });
      modalItemList.appendChild(div);
    });
  }

  search.addEventListener('input',render);
  btnExport.addEventListener('click',function(){
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download='mc-classifier.json';document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(url);},5000);
  });
  btnImportToggle.addEventListener('click',function(){ importBox.classList.toggle('hidden'); });
  btnCDNToggle.addEventListener('click',function(){ useCDN=!useCDN; btnCDNToggle.textContent=`CDN: minecraftitemids.com (${useCDN?'вкл':'выкл'})`; render(); });
  btnImportApply.addEventListener('click',function(){
    try{
      const parsed=JSON.parse(importArea.value);
      if(!Array.isArray(parsed.groups)) throw new Error('Ожидается объект { groups: [...] }');
      state=parsed; render(); alert('Импортировано');
    }catch(e){ alert('Ошибка JSON: '+e.message); }
  });
  btnImportSample.addEventListener('click',function(){ importArea.value=JSON.stringify(sampleData,null,2); });

  btnOpenModal.addEventListener('click',function(){ itemModal.classList.remove('hidden'); updateGroupOptions(); renderModalItems(); });
  btnModalClose.addEventListener('click',function(){ itemModal.classList.add('hidden'); });
  modalSearch.addEventListener('input',renderModalItems);
  btnAddGroup.addEventListener('click',function(){
    const groupName=prompt('Введите название новой группы');
    if(groupName){ state.groups.push({name:groupName, items:[]}); render(); updateGroupOptions(); }
  });

  btnModalAddSelected.addEventListener('click', function(){
    if(modalSelectedItems.length === 0){ alert('Нет выбранных предметов'); return; }
    let groupIndex = groupSelect.value;
    let targetGroup = groupIndex !== '' ? state.groups[parseInt(groupIndex)] : null;
    if(!targetGroup){ alert('Выберите группу для добавления'); return; }
    modalSelectedItems.forEach(function(it){
      // Не добавлять дубликаты
      if(!targetGroup.items.some(e => e.id === it.id)) {
        targetGroup.items.push({ id: it.id, name: it.name, stack: it.stack, icon: it.icon });
      }
    });
    render();
    itemModal.classList.add('hidden');
  });

  // --- Модалка для редактирования исходных предметов ---
  let editItemsModal = null;
  let editItemsList = null;
  let btnEditItems = null;

  // --- LOCAL STORAGE для сохранения изменений предметов ---
  const LS_KEY = 'mc_items_edit';
  function saveAllItemsToLS() {
    localStorage.setItem(LS_KEY, JSON.stringify(allItems));
  }
  function loadAllItemsFromLS() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      try {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length === allItems.length) {
          allItems = arr;
        }
      } catch(e) {}
    }
  }

  function openEditItemsModal() {
    if (!editItemsModal) {
      editItemsModal = document.createElement('div');
      editItemsModal.id = 'editItemsModal';
      editItemsModal.style.position = 'fixed';
      editItemsModal.style.top = '50%';
      editItemsModal.style.left = '50%';
      editItemsModal.style.transform = 'translate(-50%,-50%)';
      editItemsModal.style.background = 'var(--panel)';
      editItemsModal.style.borderRadius = '12px';
      editItemsModal.style.padding = '18px 12px 12px 12px';
      editItemsModal.style.boxShadow = 'var(--shadow)';
      editItemsModal.style.zIndex = '2000';
      editItemsModal.style.width = '95%';
      editItemsModal.style.maxWidth = '600px';
      editItemsModal.style.maxHeight = '80vh';
      editItemsModal.style.overflowY = 'auto';
      editItemsModal.innerHTML = '<h2 style="margin-top:0">Редактирование предметов</h2>';
      // Фильтры и поиск
      const filterRow = document.createElement('div');
      filterRow.style.display = 'flex';
      filterRow.style.gap = '8px';
      filterRow.style.marginBottom = '8px';
      filterRow.innerHTML = `
        <input id="editItemsSearch" type="text" placeholder="Поиск по id или переводу..." style="flex:2;min-width:0;" />
        <select id="editItemsStackFilter" style="flex:1;min-width:0;">
          <option value="">Стак: все</option>
          <option value="64">64</option>
          <option value="16">16</option>
          <option value="1">1</option>
        </select>
        <select id="editItemsIconFilter" style="flex:1;min-width:0;">
          <option value="">Картинка: все</option>
          <option value="yes">Есть</option>
          <option value="no">Нет</option>
        </select>
      `;
      editItemsModal.appendChild(filterRow);
      editItemsList = document.createElement('div');
      editItemsModal.appendChild(editItemsList);
      // Кнопки внизу, фиксированные
      const stickyBar = document.createElement('div');
      stickyBar.style.position = 'sticky';
      stickyBar.style.bottom = '0';
      stickyBar.style.background = 'var(--panel)';
      stickyBar.style.opacity = '1';
      stickyBar.style.padding = '14px 0 14px 0';
      stickyBar.style.display = 'flex';
      stickyBar.style.gap = '8px';
      stickyBar.style.justifyContent = 'flex-end';
      stickyBar.style.zIndex = '10';
      stickyBar.style.boxShadow = '0 -2px 12px 0 rgba(0,0,0,0.18)';
      stickyBar.style.borderTop = '1px solid rgba(110,231,255,.08)';
      stickyBar.style.height = '54px';
      stickyBar.style.minHeight = '54px';
      editItemsModal.style.paddingBottom = '0px';
      const saveBtn = document.createElement('button');
      saveBtn.textContent = 'Сохранить изменения';
      saveBtn.className = 'btn';
      // В обработчике saveBtn сохраняем в localStorage
      saveBtn.onclick = function() {
        // Сохраняем изменения в allItems
        const rows = editItemsList.querySelectorAll('.edit-item-row');
        rows.forEach((row, idx) => {
          const id = row.querySelector('.edit-id').value.trim();
          const ru = row.querySelector('.edit-ru').value.trim();
          const stack = parseInt(row.querySelector('.edit-stack').value, 10) || 64;
          allItems[row.dataset.idx].id = id;
          allItems[row.dataset.idx].ru = ru;
          allItems[row.dataset.idx].name = ru || (id.split(':')[1]||id).replace(/_/g,' ');
          allItems[row.dataset.idx].stack = stack;
        });
        saveAllItemsToLS();
        alert('Изменения применены и сохранены.');
        editItemsModal.classList.add('hidden');
      };
      stickyBar.appendChild(saveBtn);
      const closeBtn = document.createElement('button');
      closeBtn.textContent = 'Закрыть';
      closeBtn.className = 'btn secondary';
      closeBtn.onclick = function() { editItemsModal.classList.add('hidden'); };
      stickyBar.appendChild(closeBtn);
      editItemsModal.appendChild(stickyBar);
      document.body.appendChild(editItemsModal);
      // Фильтрация и поиск
      filterRow.querySelector('#editItemsSearch').addEventListener('input', renderEditItemsList);
      filterRow.querySelector('#editItemsStackFilter').addEventListener('change', renderEditItemsList);
      filterRow.querySelector('#editItemsIconFilter').addEventListener('change', renderEditItemsList);
    }
    renderEditItemsList();
    editItemsModal.classList.remove('hidden');
  }

  function renderEditItemsList() {
    const search = editItemsModal.querySelector('#editItemsSearch').value.trim().toLowerCase();
    const stackFilter = editItemsModal.querySelector('#editItemsStackFilter').value;
    const iconFilter = editItemsModal.querySelector('#editItemsIconFilter').value;
    editItemsList.innerHTML = '';
    allItems.forEach((item, idx) => {
      // Фильтрация
      if (search && !(item.id.toLowerCase().includes(search) || (item.ru||'').toLowerCase().includes(search))) return;
      if (stackFilter && String(item.stack) !== stackFilter) return;
      // Проверка наличия картинки (пробуем загрузить, но для фильтрации считаем, что есть всегда, если не хотим делать HEAD-запросы)
      let hasIcon = true;
      // Можно сделать проверку на лету, но для скорости считаем, что всегда есть (или всегда нет, если хотите)
      // if (iconFilter === 'yes' && !hasIcon) return;
      // if (iconFilter === 'no' && hasIcon) return;
      // Для реальной проверки можно реализовать отдельный механизм
      if (iconFilter === 'yes') hasIcon = true;
      if (iconFilter === 'no') hasIcon = false;
      if (iconFilter && ((iconFilter === 'yes' && !hasIcon) || (iconFilter === 'no' && hasIcon))) return;
      // Строка редактирования
      const row = document.createElement('div');
      row.className = 'edit-item-row';
      row.dataset.idx = idx;
      row.style.display = 'flex';
      row.style.gap = '6px';
      row.style.alignItems = 'center';
      row.style.marginBottom = '4px';
      // Картинка предмета
      const img = document.createElement('img');
      img.style.width = '28px';
      img.style.height = '28px';
      img.style.objectFit = 'contain';
      img.style.background = '#222';
      img.style.borderRadius = '4px';
      img.style.border = '1px solid #222';
      img.alt = item.name;
      setImgWithFallback(img, item.id, item.name);
      row.appendChild(img);
      row.innerHTML += `
        <input class="edit-id" type="text" value="${escapeHtml(item.id)}" style="width:140px" title="id" />
        <input class="edit-ru" type="text" value="${escapeHtml(item.ru||'')}" style="width:110px" title="Русское имя" />
        <input class="edit-stack" type="number" min="1" max="64" value="${item.stack||64}" style="width:44px" title="Стак" />
        <span style="font-size:11px;color:#a3b2c2">${escapeHtml(item.id.split(':')[1]||item.id)}</span>
      `;
      editItemsList.appendChild(row);
    });
  }

  // Кнопка для открытия модалки редактирования
  btnEditItems = document.createElement('button');
  btnEditItems.textContent = 'Редактировать предметы';
  btnEditItems.className = 'btn secondary';
  btnEditItems.style.marginLeft = '8px';
  btnEditItems.onclick = openEditItemsModal;
  // Добавим кнопку в header (рядом с импортом)
  const controls = document.querySelector('.controls');
  if (controls) {
    controls.appendChild(btnEditItems);
  }
});

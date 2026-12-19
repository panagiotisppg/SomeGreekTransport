// ─── favourite stops and lines ──────────────────────────────────────────────
// saved in localStorage as an ordered array, the array order is the list order
// stopName is always the original name, name is the user's own
//   bus:      { id, type, code, name, stopName }
//   train:    { id, type, stationId, name, stopName }
//   city:     { id, type, cityId, code, name, stopName, cityName, lat, lng }
//   line:     { id, type, lineCode, lineId, name, stopName }
//   cityline: { id, type, cityId, stopCode, atStop, lat, lng, lineId, color, name, stopName, cityName }
//             (city schedules are per stop, so the stop it was saved from is kept)

const FAV_STORAGE_KEY = 'favouriteStops';
const favouritesPanel = document.getElementById('favourites-panel');
const favouritesList = document.getElementById('favourites-list');
const favouritesButton = document.getElementById('favourites-button');
const favouritesClose = document.getElementById('favourites-close');
const favNamePopup = document.getElementById('fav-name-popup');
const favNameCard = document.getElementById('fav-name-card');
const favNameInput = document.getElementById('fav-name-input');
const favNameCancel = document.getElementById('fav-name-cancel');
const favNameDelete = document.getElementById('fav-name-delete');
const favNameLabel = document.getElementById('fav-name-label');

const FAV_HEART_PATH = 'M12 20.5s-7.5-4.6-9.2-9.3C1.7 8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 2.9 1.4-1.8 2.9-2.9 4.9-2.9 3.5 0 5.4 3.5 4.3 6.7-1.7 4.7-9.2 9.3-9.2 9.3z';
const FAV_ICON_BUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M8 3v0M7 21v-3M17 21v-3"/><circle cx="8" cy="14.5" r="0.6" fill="currentColor"/><circle cx="16" cy="14.5" r="0.6" fill="currentColor"/></svg>';
const FAV_ICON_TRAIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14"/><circle cx="9" cy="13.5" r="0.6" fill="currentColor"/><circle cx="15" cy="13.5" r="0.6" fill="currentColor"/><path d="M8 21l2-4M16 21l-2-4"/></svg>';
const FAV_HEART_BUTTON_HTML = `<button class="fav-heart-btn" data-fav-type="{type}" title="Add to favourites" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="${FAV_HEART_PATH}"/></svg></button>`;
const FAV_ICON_HANDLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';
const FAV_ICON_MORE = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="18.5" r="1.8"/></svg>';
const FAV_ICON_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

// ─── storage ────────────────────────────────────────────────────────────────
function loadFavourites() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveFavourites(favs) {
  try {
    localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favs));
  } catch (e) {
    console.error('Could not save favourites:', e);
  }
}

// asks the browser not to evict this site's storage under disk pressure
function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) { /* not supported */ }
}

function isFavourite(id) {
  return loadFavourites().some((f) => f.id === id);
}

function removeFavourite(id) {
  saveFavourites(loadFavourites().filter((f) => f.id !== id));
  renderFavouritesList();
}

// ─── current stop of each panel ─────────────────────────────────────────────
// returns the favourite record for whatever stop that panel currently shows
function getCurrentStopForFav(type) {
  if (type === 'bus' && currentStopProperties) {
    const code = currentStopProperties.StopCode;
    return { id: `bus:${code}`, type, code, stopName: currentStopProperties.stop_descr || String(code) };
  }
  if (type === 'train' && currentSuburbanProperties) {
    const p = currentSuburbanProperties;
    return { id: `train:${p.id}`, type, stationId: p.id, stopName: p.name };
  }
  if (type === 'city' && activeCityEntry && activeCityStop) {
    const e = activeCityEntry;
    const s = activeCityStop;
    return { id: `city:${e.id}:${s.code}`, type, cityId: e.id, code: s.code, stopName: s.name, cityName: e.name, lat: s.lat, lng: s.lng };
  }
  if (type === 'line' && currentScheduleLine && currentScheduleLine.type === 'line') {
    const l = currentScheduleLine.lineData;
    return { id: `line:${l.LineCode}`, type, lineCode: l.LineCode, lineId: l.LineID, stopName: l.LineDescrEng || l.LineID };
  }
  if (type === 'cityline' && currentScheduleLine && currentScheduleLine.type === 'cityline') {
    const { entry, stop, line } = currentScheduleLine;
    return {
      id: `cityline:${entry.id}:${stop.code}:${line.code}`, type, cityId: entry.id, stopCode: stop.code, atStop: stop.name,
      lat: stop.lat, lng: stop.lng, lineId: line.code, color: line.color, stopName: line.name || line.code, cityName: entry.name,
    };
  }
  return null;
}

// heart markup for panels that rebuild their header html (schedule title)
function favHeartButtonHtml(type) {
  return FAV_HEART_BUTTON_HTML.replace('{type}', type);
}

function setHeartState(btn, filled, animate) {
  btn.classList.toggle('filled', filled);
  btn.setAttribute('aria-pressed', String(filled));
  btn.title = filled ? 'Remove from favourites' : 'Add to favourites';
  if (animate) {
    btn.classList.remove('pop');
    void btn.offsetWidth; // restarts the animation
    btn.classList.add('pop');
  }
}

// called by the stop/schedule panels after they load a stop or line
function syncFavHearts() {
  document.querySelectorAll('.fav-heart-btn').forEach((btn) => {
    const stop = getCurrentStopForFav(btn.dataset.favType);
    setHeartState(btn, !!stop && isFavourite(stop.id), false);
  });
}

// ─── heart button + naming popup ────────────────────────────────────────────
// { mode, stop, btn } while the naming popup is open
// mode 'add': saving a new favourite, btn is the heart that opened it
// mode 'rename': changing the name of an existing favourite
let pendingFav = null;

function openFavNamePopup(stop, btn, mode = 'add') {
  pendingFav = { mode, stop, btn };
  favNameDelete.hidden = mode !== 'rename';
  const isLine = stop.type === 'line' || stop.type === 'cityline';
  favNameLabel.textContent = mode === 'rename'
    ? 'Rename this favourite'
    : `Name this ${isLine ? 'line' : 'stop'} in your favourites`;
  favNameInput.value = mode === 'rename' ? stop.name : stop.stopName;
  favNamePopup.classList.add('visible');
  setTimeout(() => { favNameInput.focus(); favNameInput.select(); }, 50);
}

function closeFavNamePopup(saved) {
  if (!pendingFav) return;
  const { mode, stop, btn } = pendingFav;
  pendingFav = null;
  favNamePopup.classList.remove('visible');
  favNameInput.blur();
  if (mode === 'rename') {
    const name = favNameInput.value.trim();
    if (saved && name) {
      saveFavourites(loadFavourites().map((f) => (f.id === stop.id ? { ...f, name } : f)));
      renderFavouritesList();
    }
    return;
  }
  if (saved) {
    const name = favNameInput.value.trim() || stop.stopName;
    const favs = loadFavourites().filter((f) => f.id !== stop.id);
    favs.push({ ...stop, name });
    saveFavourites(favs);
    requestPersistentStorage();
    renderFavouritesList();
    showPlotNotification(`Saved <span class="notif-highlight-pill" style="color:#e11d48">${escapeFavText(name)}</span> to favourites`, 'notif-gray');
  } else {
    setHeartState(btn, false, false);
  }
}

// delegated, since the schedule panel's heart is recreated with its title
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.fav-heart-btn');
  if (!btn) return;
  e.stopPropagation();
  const stop = getCurrentStopForFav(btn.dataset.favType);
  if (!stop) return;
  if (isFavourite(stop.id)) {
    removeFavourite(stop.id);
    setHeartState(btn, false, false);
    showPlotNotification('Removed from favourites', 'notif-gray');
    return;
  }
  setHeartState(btn, true, true);
  openFavNamePopup(stop, btn);
});

favNameCard.addEventListener('submit', (e) => {
  e.preventDefault();
  closeFavNamePopup(true);
});
favNameCancel.addEventListener('click', () => closeFavNamePopup(false));
// rename mode only: removes the favourite and un-fills its heart if that stop/line is open
favNameDelete.addEventListener('click', () => {
  if (!pendingFav || pendingFav.mode !== 'rename') return;
  const { stop } = pendingFav;
  closeFavNamePopup(false);
  removeFavourite(stop.id);
  syncFavHearts();
  showPlotNotification(`Removed <span class="notif-highlight-pill" style="color:#e11d48">${escapeFavText(stop.name)}</span> from favourites`, 'notif-gray');
});
favNamePopup.addEventListener('click', (e) => {
  if (e.target === favNamePopup) closeFavNamePopup(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (pendingFav) closeFavNamePopup(false);
  else if (favouritesPanel.classList.contains('visible')) closeFavouritesPanel();
});

// ─── favourites panel ───────────────────────────────────────────────────────
function isMobileWidth() {
  return window.innerWidth <= 768;
}

function openFavouritesPanel() {
  manageOpenPanels('favourites');
  // these share the panel's spot on desktop
  if (schedulePanel.classList.contains('visible')) scheduleClose.click();
  if (trainTimetablePanel.classList.contains('visible')) closeTrainTimetable();
  // on mobile every info panel is a bottom sheet in the same spot
  if (isMobileWidth()) closeAllInfoPanels();
  renderFavouritesList();
  favouritesPanel.classList.add('visible');
}

function closeFavouritesPanel() {
  favouritesPanel.classList.remove('visible');
}

favouritesButton.addEventListener('click', (e) => {
  e.stopPropagation();
  if (favouritesPanel.classList.contains('visible')) closeFavouritesPanel();
  else openFavouritesPanel();
});
favouritesClose.addEventListener('click', closeFavouritesPanel);

// closes this panel when another panel opens in the same spot:
// schedule/timetable on desktop, any bottom sheet on mobile
const favConflictObserver = new MutationObserver((mutations) => {
  if (!favouritesPanel.classList.contains('visible')) return;
  mutations.forEach((m) => {
    const panel = m.target;
    if (!panel.classList.contains('visible')) return;
    const sharesDesktopSpot = panel === schedulePanel || panel === trainTimetablePanel;
    if (sharesDesktopSpot || isMobileWidth()) closeFavouritesPanel();
  });
});
[schedulePanel, trainTimetablePanel, stopInfoPanel, cityStopPanel, suburbanStationPanel,
  metroStationPanel, tramStationPanel, ferryStationPanel, liveTrainPanel].forEach((panel) => {
  if (panel) favConflictObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });
});

function escapeFavText(text) {
  const span = document.createElement('span');
  span.textContent = text;
  return span.innerHTML;
}

function renderFavouritesList() {
  const favs = loadFavourites();
  favouritesList.innerHTML = '';
  if (favs.length === 0) {
    favouritesList.innerHTML = `<div class="fav-empty"><svg viewBox="0 0 24 24"><path d="${FAV_HEART_PATH}"/></svg><div class="info-message">No favourites yet.<br>Tap the heart on a stop or line to save it here.</div></div>`;
    return;
  }
  favs.forEach((fav) => {
    const row = document.createElement('div');
    row.className = 'fav-row';
    row.dataset.favId = fav.id;

    const handle = document.createElement('div');
    handle.className = 'fav-drag-handle';
    handle.title = 'Drag to reorder';
    handle.innerHTML = FAV_ICON_HANDLE;

    const icon = document.createElement('div');
    if (fav.type === 'line' || fav.type === 'cityline') {
      // line id pill, same look as the line pills elsewhere
      icon.className = 'fav-type-icon line';
      icon.textContent = fav.lineId;
      if (fav.color) icon.style.backgroundColor = fav.color;
    } else {
      icon.className = `fav-type-icon ${fav.type === 'train' ? 'train' : 'bus'}`;
      icon.innerHTML = fav.type === 'train' ? FAV_ICON_TRAIN : FAV_ICON_BUS;
    }

    const text = document.createElement('div');
    text.className = 'fav-text';
    const name = document.createElement('div');
    name.className = 'fav-name';
    name.textContent = fav.name;
    text.appendChild(name);
    const subParts = [];
    if (fav.stopName && fav.stopName !== fav.name) subParts.push(fav.stopName);
    if (fav.atStop) subParts.push(`at ${fav.atStop}`);
    if (fav.cityName) subParts.push(fav.cityName);
    if (subParts.length) {
      const sub = document.createElement('div');
      sub.className = 'fav-sub';
      sub.textContent = subParts.join(' · ');
      text.appendChild(sub);
    }

    const openBtn = document.createElement('button');
    openBtn.className = 'fav-open-btn';
    openBtn.title = 'Open stop';
    openBtn.innerHTML = FAV_ICON_OPEN;
    openBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFavouriteStop(fav);
    });

    const renameBtn = document.createElement('button');
    renameBtn.className = 'fav-more-btn';
    renameBtn.title = 'Rename';
    renameBtn.innerHTML = FAV_ICON_MORE;
    renameBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFavNamePopup(fav, null, 'rename');
    });

    row.append(handle, icon, text, renameBtn, openBtn);
    attachFavDrag(handle, row);
    favouritesList.appendChild(row);
  });
}

// ─── drag to reorder ────────────────────────────────────────────────────────
// the dragged row follows the pointer with a transform and the rows it
// passes slide up/down to open a gap; the dom order only changes once on
// release, after the row has settled into the gap
const FAV_SETTLE_MS = 200;
const FAV_AUTOSCROLL_EDGE = 48;
const FAV_AUTOSCROLL_MAX_SPEED = 10;

function attachFavDrag(handle, row) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (favouritesList.classList.contains('is-dragging')) return;
    e.preventDefault();

    const rows = [...favouritesList.querySelectorAll('.fav-row')];
    const startIndex = rows.indexOf(row);
    // offsets inside the list's scrolled content, measured once
    const tops = rows.map((r) => r.offsetTop);
    const heights = rows.map((r) => r.offsetHeight);
    const gap = parseFloat(getComputedStyle(favouritesList).rowGap) || 0;
    const slot = heights[startIndex] + gap;
    const minDy = tops[0] - tops[startIndex];
    const maxDy = tops[rows.length - 1] + heights[rows.length - 1] - heights[startIndex] - tops[startIndex];
    const startY = e.clientY;
    const startScroll = favouritesList.scrollTop;
    let lastClientY = e.clientY;
    let targetIndex = startIndex;
    let rafId = null;

    row.classList.add('dragging');
    favouritesList.classList.add('is-dragging');

    const update = () => {
      const dy = Math.min(maxDy, Math.max(minDy, lastClientY - startY + favouritesList.scrollTop - startScroll));
      row.style.transform = `translateY(${dy}px) scale(1.03)`;
      const center = tops[startIndex] + dy + heights[startIndex] / 2;
      // target = how many of the other rows have their midpoint above the dragged row's center
      // (rows below count on equality too, so the clamped bottom position reaches the last slot)
      targetIndex = 0;
      rows.forEach((r, i) => {
        if (i === startIndex) return;
        const mid = tops[i] + heights[i] / 2;
        if (i < startIndex ? center > mid : center >= mid) targetIndex++;
      });
      rows.forEach((r, i) => {
        if (i === startIndex) return;
        let shift = 0;
        if (i > startIndex && i <= targetIndex) shift = -slot;
        else if (i < startIndex && i >= targetIndex) shift = slot;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };

    // keeps scrolling while the pointer is held near the list's edge
    const autoScroll = () => {
      const rect = favouritesList.getBoundingClientRect();
      let speed = 0;
      if (lastClientY < rect.top + FAV_AUTOSCROLL_EDGE) speed = -(rect.top + FAV_AUTOSCROLL_EDGE - lastClientY);
      else if (lastClientY > rect.bottom - FAV_AUTOSCROLL_EDGE) speed = lastClientY - (rect.bottom - FAV_AUTOSCROLL_EDGE);
      if (speed) {
        const step = Math.max(-FAV_AUTOSCROLL_MAX_SPEED, Math.min(FAV_AUTOSCROLL_MAX_SPEED, speed / 4));
        const before = favouritesList.scrollTop;
        favouritesList.scrollTop += step;
        if (favouritesList.scrollTop !== before) update();
      }
      rafId = requestAnimationFrame(autoScroll);
    };
    rafId = requestAnimationFrame(autoScroll);

    const onMove = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      lastClientY = ev.clientY;
      update();
    };

    const onUp = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      cancelAnimationFrame(rafId);

      // glide into the gap, then commit the new order to the dom and storage
      const finalDy = targetIndex > startIndex
        ? tops[targetIndex] + heights[targetIndex] - heights[startIndex] - tops[startIndex]
        : tops[targetIndex] - tops[startIndex];
      row.classList.remove('dragging');
      row.classList.add('settling');
      row.style.transform = `translateY(${finalDy}px)`;

      setTimeout(() => {
        rows.forEach((r) => { r.style.transition = 'none'; r.style.transform = ''; });
        row.classList.remove('settling');
        const reordered = rows.filter((r) => r !== row);
        reordered.splice(targetIndex, 0, row);
        reordered.forEach((r) => favouritesList.appendChild(r));
        void favouritesList.offsetHeight; // applies the reset before transitions come back
        rows.forEach((r) => { r.style.transition = ''; });
        favouritesList.classList.remove('is-dragging');

        if (targetIndex !== startIndex) {
          const byId = new Map(loadFavourites().map((f) => [f.id, f]));
          saveFavourites(reordered.map((r) => byId.get(r.dataset.favId)).filter(Boolean));
        }
      }, FAV_SETTLE_MS);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}

// ─── opening a saved stop ───────────────────────────────────────────────────
function openFavouriteStop(fav) {
  if (isMobileWidth()) closeFavouritesPanel();
  if (fav.type === 'bus') openFavBusStop(fav);
  else if (fav.type === 'train') openFavTrainStation(fav);
  else if (fav.type === 'city') openFavCityStop(fav);
  else if (fav.type === 'line') openFavLine(fav);
  else if (fav.type === 'cityline') openFavCityLine(fav);
}

function showFavNotFound() {
  showPlotNotification('Could not find this stop right now', 'notif-gray');
}

function openFavBusStop(fav) {
  const feature = mergedStopsGeoJSON.features.find((f) => f.properties.StopCode == fav.code);
  if (!feature) { showFavNotFound(); return; }
  if (selectedStopMarker) selectedStopMarker.remove();
  if (selectedHeadingMarker) selectedHeadingMarker.remove();
  const lngLat = feature.geometry.coordinates;
  map.flyTo({ center: lngLat, zoom: getStopFocusZoom(), duration: 750 });
  const stopProps = { ...feature.properties };
  if (stopStreetmap.has(stopProps.StopCode)) stopProps.stop_street = stopStreetmap.get(stopProps.StopCode);
  currentStopProperties = stopProps;
  const style = getSelectedStopStyle();
  selectedStopMarker = new maplibregl.Marker({ element: createDotMarkerElement(style.radius * 2, style.fillColor, { strokeWidth: style.weight }) })
    .setLngLat(lngLat)
    .addTo(map);
  showStopInfo(currentStopProperties);
}

function openFavTrainStation(fav) {
  const feature = suburbanStopsGeoJSON.features.find((f) => f.properties.id == fav.stationId);
  if (!feature) { showFavNotFound(); return; }
  map.flyTo({ center: feature.geometry.coordinates, zoom: 16, duration: 750 });
  showSuburbanInfo(feature.properties);
}

// city stops only exist once that city's data is loaded, which happens when
// the map is zoomed into it - flies there first, then waits for the stop
async function loadFavCityStop(cityId, stopCode, lat, lng) {
  const entry = CITY_REGISTRY.find((c) => c.id === cityId);
  if (!entry) return null;
  if (!toggleOtherCities.checked) {
    toggleOtherCities.checked = true;
    toggleOtherCities.dispatchEvent(new Event('change'));
  }
  map.flyTo({ center: [lng, lat], zoom: 16, duration: 750 });
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const stop = entry.expanded && entry.stopsByCode && entry.stopsByCode.get(stopCode);
    if (stop) return { entry, stop };
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return null;
}

async function openFavCityStop(fav) {
  const found = await loadFavCityStop(fav.cityId, fav.code, fav.lat, fav.lng);
  if (!found) { showFavNotFound(); return; }
  showCityStopInfo(found.entry, found.stop);
}

function openFavLine(fav) {
  showSchedulePanel({ LineCode: fav.lineCode, LineID: fav.lineId, LineDescrEng: fav.stopName });
}

// opens the stop it was saved from first, since its schedule comes from that stop's data
async function openFavCityLine(fav) {
  const found = await loadFavCityStop(fav.cityId, fav.stopCode, fav.lat, fav.lng);
  if (!found) { showFavNotFound(); return; }
  await showCityStopInfo(found.entry, found.stop);
  const line = found.stop.lines.find((l) => l.code === fav.lineId);
  if (!line) { showFavNotFound(); return; }
  showCitySchedule(found.entry, line);
}

renderFavouritesList();

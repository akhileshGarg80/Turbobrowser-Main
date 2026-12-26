'use strict';

const api = window.turboAPI;

let appState = null;
let homeEditMode = false;
let recentsOpen = false;
let modalOpen = false;
let activeModalType = '';
let findOpen = false;
let liveRefreshTimer = null;
let focusedRecentsIdx = 0;
let isSyncingRecents = false;
let toastTimer = null;

const el = (id) => document.getElementById(id);

const ACCOUNT_COLORS = ['#0EA5E9', '#D946EF', '#22C55E', '#F59E0B', '#F43F5E', '#8B5CF6', '#14B8A6'];

function showToast(msg) {
  const node = el('toast');
  node.textContent = msg;
  node.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.add('hidden'), 2400);
}

function hostOf(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function brandColorFor(seed) {
  const palette = ['#0ea5e9', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#14b8a6'];
  let hash = 0;
  const s = String(seed || 'W');
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

function faviconUrlFor(rawUrl) {
  const host = hostOf(rawUrl);
  if (!host) return '';
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
}

function groupColorForProfile(profileId) {
  if (!appState) return '#38BDF8';
  const g = appState.accountGroups.find((item) => item.profileId === profileId);
  return g ? g.colorHex : '#38BDF8';
}

function getActiveTab() {
  if (!appState) return null;
  return appState.tabs.find((t) => t.id === appState.activeTabId) || null;
}

function syncOverlayFlag() {
  const shouldHideWeb = recentsOpen || modalOpen;
  api.setOverlayOpen(shouldHideWeb);
}

function openFindBar() {
  findOpen = true;
  document.body.classList.add('find-open');
  el('findBar').classList.remove('hidden');
  api.setFindBarOpen(true);
  const input = el('findInput');
  input.focus();
  input.select();
}

function closeFindBar() {
  findOpen = false;
  document.body.classList.remove('find-open');
  el('findBar').classList.add('hidden');
  el('findCount').textContent = '0 / 0';
  api.stopFindInPage();
  api.setFindBarOpen(false);
}

function renderTopBar() {
  const active = getActiveTab();
  const hasUrl = Boolean(active && active.url && active.url !== 'about:blank');
  const showWeb = Boolean(active && !active.showingHome && hasUrl);

  document.body.classList.toggle('fullscreen', Boolean(appState.isHtmlFullscreen));
  document.body.setAttribute('data-theme', appState.settings.homeTheme || 'aurora');

  el('btnBack').disabled = !active || (!active.canGoBack && !showWeb);
  el('btnForward').disabled = !active || !active.canGoForward;
  el('btnReload').disabled = !hasUrl;
  el('tabCountBadge').textContent = String(appState.tabs.length);

  const shieldBtn = el('btnShield');
  const shieldBadge = el('shieldBadge');
  const blocked = Number(appState.adsBlockedCount) || 0;
  shieldBtn.classList.toggle('active', Boolean(appState.settings.adBlockEnabled));
  shieldBtn.title = appState.settings.adBlockEnabled
    ? `Ad Shield ON — ${blocked} blocked`
    : 'Ad Shield OFF — click to enable';
  if (appState.settings.adBlockEnabled && blocked > 0) {
    shieldBadge.textContent = blocked > 99 ? '99+' : String(blocked);
    shieldBadge.classList.remove('hidden');
  } else {
    shieldBadge.classList.add('hidden');
  }

  el('downloadsBadge').classList.toggle('hidden', !(appState.activeDownloadsCount > 0));

  const omnibox = el('omnibox');
  omnibox.classList.toggle('private', Boolean(active && active.isIncognito));

  const pill = el('activeProfilePill');
  if (active && active.isIncognito) {
    pill.textContent = 'Private';
    pill.style.background = 'rgba(147,51,234,0.28)';
    pill.style.color = '#e9d5ff';
    pill.style.borderColor = 'rgba(168,85,247,0.6)';
    pill.classList.remove('hidden');
  } else if (active && active.profileLabel) {
    const col = groupColorForProfile(active.profileId);
    pill.textContent = active.profileLabel;
    pill.style.background = `${col}22`;
    pill.style.color = col;
    pill.style.borderColor = `${col}66`;
    pill.classList.remove('hidden');
  } else {
    pill.classList.add('hidden');
  }

  const input = el('urlInput');
  if (document.activeElement !== input) {
    input.value = showWeb ? active.url : '';
  }

  const isBookmarked = hasUrl && appState.bookmarks.some((b) => b.url === active.url);
  el('btnBookmark').classList.toggle('active', isBookmarked);
  el('btnDesktopToggle').classList.toggle('active', Boolean(active && active.isDesktopMode));
  el('progressLine').classList.toggle('loading', Boolean(active && active.isLoading && showWeb));
}

function renderErrorScreen() {
  const active = getActiveTab();
  const hasError = Boolean(active && !active.showingHome && active.loadError);
  el('errorScreen').classList.toggle('hidden', !hasError);
  if (hasError) {
    el('errorMessage').textContent = active.loadError;
    el('errorUrl').textContent = active.url || '';
  }
}

function createIconElement(name, url) {
  const box = document.createElement('div');
  box.className = 'app-icon-box';
  box.style.background = brandColorFor(url || name);
  const letter = document.createElement('span');
  letter.textContent = (name || 'W').trim().charAt(0).toUpperCase();
  box.appendChild(letter);

  const fav = faviconUrlFor(url);
  if (fav) {
    const img = document.createElement('img');
    img.src = fav;
    img.alt = '';
    img.onload = () => {
      box.style.background = '#ffffff';
      letter.style.display = 'none';
    };
    img.onerror = () => {
      img.remove();
    };
    box.appendChild(img);
  }
  return box;
}

function attachDragReorder(cell, groupId, orderedIds, startIdx, allCells) {
  let holding = false;
  let dragging = false;
  let holdTimer = null;
  let startX = 0;
  let currentIdx = startIdx;
  const slotStep = 88;

  const clearHold = () => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    holding = false;
  };

  cell.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || allCells.length <= 1) return;
    startX = e.clientX;
    currentIdx = startIdx;
    holding = true;
    dragging = false;
    holdTimer = setTimeout(() => {
      if (!holding) return;
      dragging = true;
      cell.setPointerCapture(e.pointerId);
      cell.classList.add('dragging');
    }, 240);
  });

  cell.addEventListener('pointermove', (e) => {
    if (!holding) return;
    const dx = e.clientX - startX;
    if (!dragging) {
      if (Math.abs(dx) > 9) clearHold();
      return;
    }
    cell.style.transform = `translateX(${dx}px) scale(1.14)`;
    const deltaSlots = Math.round(dx / slotStep);
    const nextIdx = Math.max(0, Math.min(allCells.length - 1, startIdx + deltaSlots));
    if (nextIdx !== currentIdx) {
      currentIdx = nextIdx;
      allCells.forEach((sib, idx) => {
        if (idx === startIdx) return;
        let shift = 0;
        if (currentIdx > startIdx && idx > startIdx && idx <= currentIdx) shift = -slotStep;
        if (currentIdx < startIdx && idx >= currentIdx && idx < startIdx) shift = slotStep;
        sib.style.transform = shift ? `translateX(${shift}px)` : '';
      });
    }
  });

  const endDrag = async () => {
    const wasDragging = dragging;
    clearHold();
    dragging = false;
    cell.classList.remove('dragging');
    cell.style.transform = '';
    allCells.forEach((sib) => {
      sib.style.transform = '';
    });

    if (wasDragging) {
      cell.dataset.justDragged = '1';
      setTimeout(() => {
        delete cell.dataset.justDragged;
      }, 120);
      if (currentIdx !== startIdx) {
        const [moved] = orderedIds.splice(startIdx, 1);
        orderedIds.splice(currentIdx, 0, moved);
        await api.reorderGroupSites(groupId, orderedIds);
      }
    }
  };

  cell.addEventListener('pointerup', endDrag);
  cell.addEventListener('pointercancel', endDrag);
}

function renderHome() {
  const active = getActiveTab();
  const hasUrl = Boolean(active && active.url && active.url !== 'about:blank');
  const showHome = !active || active.showingHome || !hasUrl;

  el('homeScreen').classList.toggle('hidden', !showHome);
  el('btnHomeEdit').classList.toggle('active', homeEditMode);
  el('editModeBanner').classList.toggle('hidden', !homeEditMode);

  const container = el('groupsContainer');
  container.innerHTML = '';

  const groups = appState.accountGroups || [];
  const sites = appState.quickSites || [];

  for (const group of groups) {
    const wrap = document.createElement('div');
    wrap.className = 'group-wrap';
    wrap.style.setProperty('--group-color', group.colorHex || '#0EA5E9');

    const ear = document.createElement('div');
    ear.className = 'group-ear';
    const dot = document.createElement('span');
    dot.className = 'group-dot';
    const earLabel = document.createElement('span');
    earLabel.textContent = group.name;
    ear.appendChild(dot);
    ear.appendChild(earLabel);

    const card = document.createElement('div');
    card.className = 'group-card';

    const groupSites = sites.filter((s) => s.groupId === group.id);
    const orderedIds = groupSites.map((s) => s.id);
    const appCells = [];

    groupSites.forEach((site, idx) => {
      const cell = document.createElement('div');
      cell.className = `app-cell${homeEditMode ? ' edit-mode' : ''}`;
      cell.appendChild(createIconElement(site.name, site.url));
      const lbl = document.createElement('span');
      lbl.className = 'app-label';
      lbl.textContent = site.name;
      cell.appendChild(lbl);

      cell.addEventListener('click', () => {
        if (cell.dataset.justDragged) return;
        if (homeEditMode) {
          openSiteModal(site, group.id);
        } else {
          api.openSite(site.id);
        }
      });

      appCells.push(cell);
      card.appendChild(cell);
      attachDragReorder(cell, group.id, orderedIds, idx, appCells);
    });

    const addCell = document.createElement('div');
    addCell.className = 'app-cell add-cell';
    const addBox = document.createElement('div');
    addBox.className = 'app-icon-box';
    addBox.textContent = '+';
    const addLbl = document.createElement('span');
    addLbl.className = 'app-label';
    addLbl.textContent = 'Add';
    addCell.appendChild(addBox);
    addCell.appendChild(addLbl);
    addCell.addEventListener('click', () => openSiteModal(null, group.id));
    card.appendChild(addCell);

    wrap.appendChild(ear);
    wrap.appendChild(card);
    container.appendChild(wrap);
  }

  const recentSection = el('recentSection');
  const recentList = el('recentList');
  const entries = appState.bookmarks.length > 0 ? appState.bookmarks : appState.history;
  if (!entries.length) {
    recentSection.classList.add('hidden');
  } else {
    recentSection.classList.remove('hidden');
    el('recentSectionTitle').textContent = appState.bookmarks.length > 0 ? 'Bookmarks' : 'Recently Visited';
    recentList.innerHTML = '';
    entries.slice(0, 6).forEach((entry) => {
      const item = document.createElement('div');
      item.className = 'recent-item';
      const icon = createIconElement(entry.title, entry.url);
      icon.style.width = '34px';
      icon.style.height = '34px';
      icon.style.borderRadius = '10px';
      icon.style.flex = '0 0 auto';
      const meta = document.createElement('div');
      meta.className = 'meta';
      const t = document.createElement('div');
      t.className = 'title';
      t.textContent = entry.title || hostOf(entry.url);
      const u = document.createElement('div');
      u.className = 'url';
      u.textContent = hostOf(entry.url) || entry.url;
      meta.appendChild(t);
      meta.appendChild(u);
      item.appendChild(icon);
      item.appendChild(meta);
      item.addEventListener('click', () => api.navigate(entry.url));
      recentList.appendChild(item);
    });
  }
}

function renderRecents() {
  if (!recentsOpen || !appState) return;
  const carousel = el('recentsCarousel');
  const strip = el('recentsMiniStrip');
  el('cbLiveMode').checked = Boolean(appState.settings.recentsLiveMode);

  carousel.innerHTML = '';
  strip.innerHTML = '';

  appState.tabs.forEach((tab, idx) => {
    const color = tab.isIncognito ? '#9333EA' : groupColorForProfile(tab.profileId);
    const card = document.createElement('div');
    card.className = 'tab-card';

    const head = document.createElement('div');
    head.className = 'tab-card-header';
    const badge = document.createElement('div');
    badge.className = 'tab-card-badge';
    badge.style.background = tab.favicon ? '#fff' : color;
    if (tab.favicon) {
      const img = document.createElement('img');
      img.src = tab.favicon;
      badge.appendChild(img);
    } else {
      badge.textContent = tab.isIncognito ? 'P' : (tab.profileLabel || tab.title || 'T').slice(0, 2).toUpperCase();
    }
    const title = document.createElement('div');
    title.className = 'tab-card-title';
    title.textContent = tab.isIncognito
      ? `Private · ${tab.title}`
      : tab.profileLabel
        ? `${tab.profileLabel} · ${tab.title}`
        : tab.title;
    title.addEventListener('click', () => {
      closeRecents();
      api.switchTab(tab.id, true);
    });

    head.appendChild(badge);
    head.appendChild(title);

    if (tab.isAudible || tab.isMuted) {
      const muteBtn = document.createElement('button');
      muteBtn.className = 'tab-card-action';
      muteBtn.title = tab.isMuted ? 'Unmute tab' : 'Mute tab';
      muteBtn.textContent = tab.isMuted ? '🔇' : '🔊';
      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        api.toggleMuteTab(tab.id);
      });
      head.appendChild(muteBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.className = 'tab-card-close';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      api.closeTab(tab.id);
    });
    head.appendChild(closeBtn);

    const preview = document.createElement('div');
    preview.className = 'tab-card-preview';
    preview.style.borderColor = idx === appState.activeIndex ? color : '#334155';
    if (tab.thumbnail) {
      const thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.src = tab.thumbnail;
      preview.appendChild(thumb);
    } else {
      const fb = document.createElement('div');
      fb.className = 'fallback';
      const logo = document.createElement('img');
      logo.src = '../../assets/icon.png';
      const txt = document.createElement('div');
      txt.textContent = tab.url ? hostOf(tab.url) || tab.url : 'Speed Dial Home';
      fb.appendChild(logo);
      fb.appendChild(txt);
      preview.appendChild(fb);
    }
    preview.addEventListener('click', () => {
      closeRecents();
      api.switchTab(tab.id, true);
    });

    card.appendChild(head);
    card.appendChild(preview);
    carousel.appendChild(card);

    const mini = document.createElement('div');
    mini.className = `mini-thumb${idx === focusedRecentsIdx ? ' active' : ''}`;
    if (tab.thumbnail) {
      const mImg = document.createElement('img');
      mImg.src = tab.thumbnail;
      mini.appendChild(mImg);
    } else {
      mini.textContent = (tab.title || 'T').charAt(0).toUpperCase();
    }
    if (tab.isIncognito || tab.profileLabel) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = color;
      mini.appendChild(dot);
    }
    mini.addEventListener('click', () => {
      if (idx === focusedRecentsIdx) {
        closeRecents();
        api.switchTab(tab.id, true);
      } else {
        focusedRecentsIdx = idx;
        scrollRecentsTo(idx, true);
        updateMiniActive();
      }
    });
    strip.appendChild(mini);
  });
}

function updateMiniActive() {
  Array.from(el('recentsMiniStrip').children).forEach((node, idx) => {
    node.classList.toggle('active', idx === focusedRecentsIdx);
  });
}

function scrollRecentsTo(idx, smooth) {
  const carousel = el('recentsCarousel');
  const strip = el('recentsMiniStrip');
  const bigCard = carousel.children[idx];
  const miniCard = strip.children[idx];
  isSyncingRecents = true;
  if (bigCard) bigCard.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', inline: 'center', block: 'nearest' });
  if (miniCard) miniCard.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', inline: 'center', block: 'nearest' });
  setTimeout(() => {
    isSyncingRecents = false;
  }, 280);
}

async function openRecents() {
  recentsOpen = true;
  focusedRecentsIdx = Math.max(0, appState.activeIndex);
  el('recentsOverlay').classList.remove('hidden');
  syncOverlayFlag();
  await api.refreshThumbnails();
  renderRecents();
  requestAnimationFrame(() => scrollRecentsTo(focusedRecentsIdx, false));
  startLiveTimerIfNeeded();
}

function closeRecents() {
  recentsOpen = false;
  stopLiveTimer();
  el('recentsOverlay').classList.add('hidden');
  syncOverlayFlag();
}

function startLiveTimerIfNeeded() {
  stopLiveTimer();
  if (recentsOpen && appState.settings.recentsLiveMode) {
    liveRefreshTimer = setInterval(() => {
      if (recentsOpen && appState.settings.recentsLiveMode) {
        api.refreshThumbnails();
      }
    }, 1300);
  }
}

function stopLiveTimer() {
  if (liveRefreshTimer) {
    clearInterval(liveRefreshTimer);
    liveRefreshTimer = null;
  }
}

function openModal(title, type, builder) {
  modalOpen = true;
  activeModalType = type;
  el('modalTitle').textContent = title;
  const body = el('modalBody');
  body.innerHTML = '';
  builder(body);
  el('modalBackdrop').classList.remove('hidden');
  syncOverlayFlag();
}

function closeModal() {
  modalOpen = false;
  activeModalType = '';
  el('modalBackdrop').classList.add('hidden');
  syncOverlayFlag();
}

function renderDownloadsModalBody(body) {
  body.innerHTML = '';
  const topRow = document.createElement('div');
  topRow.className = 'btn-row';
  topRow.style.marginTop = '0';
  topRow.style.justifyContent = 'space-between';

  const folderBtn = document.createElement('button');
  folderBtn.className = 'secondary-btn';
  folderBtn.textContent = 'Open Downloads Folder';
  folderBtn.onclick = () => api.openDownloadsFolder();

  const clearBtn = document.createElement('button');
  clearBtn.className = 'danger-btn';
  clearBtn.textContent = 'Clear Completed';
  clearBtn.onclick = () => api.clearDownloads();

  topRow.appendChild(folderBtn);
  topRow.appendChild(clearBtn);
  body.appendChild(topRow);

  const list = appState.downloads || [];
  if (!list.length) {
    const empty = document.createElement('p');
    empty.style.color = '#94a3b8';
    empty.style.fontSize = '13px';
    empty.style.padding = '12px 0';
    empty.textContent = 'No downloads yet. Any file you download appears here.';
    body.appendChild(empty);
    return;
  }

  list.forEach((dl) => {
    const item = document.createElement('div');
    item.className = 'list-item';

    const info = document.createElement('div');
    info.className = 'info';
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = dl.filename;

    const sub = document.createElement('div');
    sub.className = 'sub';
    const pct = dl.totalBytes > 0 ? Math.min(100, Math.round((dl.receivedBytes / dl.totalBytes) * 100)) : 0;
    if (dl.state === 'progressing') {
      sub.textContent = dl.isPaused
        ? `Paused · ${formatBytes(dl.receivedBytes)} / ${dl.totalBytes ? formatBytes(dl.totalBytes) : '...'}`
        : `${pct}% · ${formatBytes(dl.receivedBytes)} / ${dl.totalBytes ? formatBytes(dl.totalBytes) : '...'}`;
    } else if (dl.state === 'completed') {
      sub.textContent = `Completed · ${formatBytes(dl.totalBytes || dl.receivedBytes)}`;
    } else {
      sub.textContent = dl.state === 'cancelled' ? 'Cancelled' : 'Interrupted';
    }
    info.appendChild(title);
    info.appendChild(sub);

    if (dl.state === 'progressing') {
      const bar = document.createElement('div');
      bar.className = 'dl-progress';
      const fill = document.createElement('div');
      fill.className = 'dl-progress-fill';
      fill.style.width = `${Math.max(4, pct)}%`;
      bar.appendChild(fill);
      info.appendChild(bar);
    }

    const actions = document.createElement('div');
    actions.className = 'dl-actions';
    if (dl.state === 'progressing') {
      const pauseBtn = document.createElement('button');
      pauseBtn.className = 'secondary-btn';
      pauseBtn.textContent = dl.isPaused ? 'Resume' : 'Pause';
      pauseBtn.onclick = () => api.downloadAction(dl.id, 'pause');
      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'danger-btn';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.onclick = () => api.downloadAction(dl.id, 'cancel');
      actions.appendChild(pauseBtn);
      actions.appendChild(cancelBtn);
    } else if (dl.state === 'completed' && dl.savePath) {
      const openBtn = document.createElement('button');
      openBtn.className = 'secondary-btn';
      openBtn.textContent = 'Open';
      openBtn.onclick = () => api.downloadAction(dl.id, 'open');
      const showBtn = document.createElement('button');
      showBtn.className = 'secondary-btn';
      showBtn.textContent = 'Folder';
      showBtn.onclick = () => api.downloadAction(dl.id, 'reveal');
      actions.appendChild(openBtn);
      actions.appendChild(showBtn);
    }

    item.appendChild(info);
    item.appendChild(actions);
    body.appendChild(item);
  });
}

function openDownloadsModal() {
  openModal('Downloads', 'downloads', renderDownloadsModalBody);
}

function openSiteModal(site, preselectedGroupId) {
  const isEdit = Boolean(site);
  openModal(isEdit ? 'Edit App Shortcut' : 'Add App Shortcut', 'site', (body) => {
    const nameField = document.createElement('div');
    nameField.className = 'field';
    const nameLbl = document.createElement('label');
    nameLbl.textContent = 'App Name';
    const nameInput = document.createElement('input');
    nameInput.id = 'fSiteName';
    nameInput.placeholder = 'e.g. YouTube';
    nameInput.value = isEdit ? site.name : '';
    nameField.appendChild(nameLbl);
    nameField.appendChild(nameInput);

    const urlField = document.createElement('div');
    urlField.className = 'field';
    const urlLbl = document.createElement('label');
    urlLbl.textContent = 'Website URL';
    const urlInput = document.createElement('input');
    urlInput.id = 'fSiteUrl';
    urlInput.placeholder = 'https://www.youtube.com';
    urlInput.value = isEdit ? site.url : '';
    urlField.appendChild(urlLbl);
    urlField.appendChild(urlInput);

    const grpField = document.createElement('div');
    grpField.className = 'field';
    const sel = document.createElement('select');
    sel.id = 'fSiteGroup';
    appState.accountGroups.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = g.name;
      sel.appendChild(opt);
    });
    sel.value = isEdit ? site.groupId : preselectedGroupId || appState.accountGroups[0]?.id || '';
    const grpLbl = document.createElement('label');
    grpLbl.textContent = 'Account Space';
    grpField.appendChild(grpLbl);
    grpField.appendChild(sel);

    body.appendChild(nameField);
    body.appendChild(urlField);
    body.appendChild(grpField);

    const row = document.createElement('div');
    row.className = 'btn-row';
    if (isEdit) {
      const delBtn = document.createElement('button');
      delBtn.className = 'danger-btn';
      delBtn.textContent = 'Remove';
      delBtn.onclick = async () => {
        await api.deleteSite(site.id);
        closeModal();
        showToast(`${site.name} removed`);
      };
      row.appendChild(delBtn);
    }
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'secondary-btn';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.onclick = closeModal;
    const saveBtn = document.createElement('button');
    saveBtn.className = 'primary-btn';
    saveBtn.textContent = isEdit ? 'Save' : 'Add App';
    saveBtn.onclick = async () => {
      const ok = await api.saveSite({
        id: isEdit ? site.id : undefined,
        name: nameInput.value.trim(),
        url: urlInput.value.trim(),
        groupId: sel.value
      });
      if (ok) {
        closeModal();
        showToast(isEdit ? 'App updated' : 'App added');
      } else {
        showToast('Enter a valid name and URL');
      }
    };
    row.appendChild(cancelBtn);
    row.appendChild(saveBtn);
    body.appendChild(row);
  });
}

function openGroupModal(group) {
  const isEdit = Boolean(group);
  let chosenColor = isEdit ? group.colorHex : ACCOUNT_COLORS[0];
  openModal(isEdit ? 'Edit Account Space' : 'New Account Space', 'group', (body) => {
    const fName = document.createElement('div');
    fName.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = 'Account Name';
    const input = document.createElement('input');
    input.placeholder = 'e.g. Work Gmail';
    input.value = isEdit ? group.name : '';
    fName.appendChild(lbl);
    fName.appendChild(input);
    body.appendChild(fName);

    const fCol = document.createElement('div');
    fCol.className = 'field';
    const colLbl = document.createElement('label');
    colLbl.textContent = 'Accent Color';
    const swatches = document.createElement('div');
    swatches.className = 'color-swatches';
    ACCOUNT_COLORS.forEach((hex) => {
      const s = document.createElement('div');
      s.className = `swatch${hex === chosenColor ? ' selected' : ''}`;
      s.style.background = hex;
      s.onclick = () => {
        chosenColor = hex;
        Array.from(swatches.children).forEach((c) => c.classList.remove('selected'));
        s.classList.add('selected');
      };
      swatches.appendChild(s);
    });
    fCol.appendChild(colLbl);
    fCol.appendChild(swatches);
    body.appendChild(fCol);

    const row = document.createElement('div');
    row.className = 'btn-row';
    if (isEdit && !group.isOther) {
      const del = document.createElement('button');
      del.className = 'danger-btn';
      del.textContent = 'Delete';
      del.onclick = async () => {
        await api.deleteGroup(group.id);
        openManageSpacesModal();
      };
      row.appendChild(del);
    }
    const back = document.createElement('button');
    back.className = 'secondary-btn';
    back.textContent = 'Cancel';
    back.onclick = openManageSpacesModal;
    const save = document.createElement('button');
    save.className = 'primary-btn';
    save.textContent = 'Save';
    save.onclick = async () => {
      const ok = await api.saveGroup({
        id: isEdit ? group.id : undefined,
        name: input.value.trim(),
        colorHex: chosenColor
      });
      if (ok) openManageSpacesModal();
    };
    row.appendChild(back);
    row.appendChild(save);
    body.appendChild(row);
  });
}

function openManageSpacesModal() {
  openModal('Manage Account Spaces', 'spaces', (body) => {
    appState.accountGroups.forEach((g) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      const dot = document.createElement('span');
      dot.style.width = '10px';
      dot.style.height = '10px';
      dot.style.borderRadius = '50%';
      dot.style.flexShrink = '0';
      dot.style.background = g.colorHex;
      const info = document.createElement('div');
      info.className = 'info';
      const t = document.createElement('div');
      t.className = 'title';
      t.textContent = g.name;
      const sub = document.createElement('div');
      sub.className = 'sub';
      sub.textContent = g.isOther ? 'Default shared session' : 'Isolated cookies & login container';
      info.appendChild(t);
      info.appendChild(sub);

      const clearBtn = document.createElement('button');
      clearBtn.className = 'danger-btn';
      clearBtn.textContent = 'Logout';
      clearBtn.title = 'Clear cookies & storage for this space';
      clearBtn.onclick = () => api.clearGroupCookies(g.id);

      const edit = document.createElement('button');
      edit.className = 'secondary-btn';
      edit.textContent = 'Edit';
      edit.onclick = () => openGroupModal(g);

      item.appendChild(dot);
      item.appendChild(info);
      item.appendChild(clearBtn);
      item.appendChild(edit);
      body.appendChild(item);
    });
    const addBtn = document.createElement('button');
    addBtn.className = 'primary-btn full';
    addBtn.textContent = '+ Create Account Space';
    addBtn.onclick = () => openGroupModal(null);
    body.appendChild(addBtn);
  });
}

function openEntriesModal(title, list, isHistory) {
  openModal(title, isHistory ? 'history' : 'bookmarks', (body) => {
    if (!list.length) {
      const p = document.createElement('p');
      p.style.color = '#94a3b8';
      p.style.fontSize = '13px';
      p.textContent = isHistory ? 'No browsing history yet.' : 'No bookmarks saved yet.';
      body.appendChild(p);
      return;
    }
    if (isHistory) {
      const clear = document.createElement('button');
      clear.className = 'danger-btn';
      clear.textContent = 'Clear All History';
      clear.onclick = async () => {
        await api.clearHistory();
        closeModal();
        showToast('History cleared');
      };
      body.appendChild(clear);
    }
    list.slice(0, 80).forEach((entry) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.style.cursor = 'pointer';
      const info = document.createElement('div');
      info.className = 'info';
      const t = document.createElement('div');
      t.className = 'title';
      t.textContent = entry.title || hostOf(entry.url);
      const s = document.createElement('div');
      s.className = 'sub';
      s.textContent = entry.url;
      info.appendChild(t);
      info.appendChild(s);
      item.appendChild(info);
      item.onclick = () => {
        closeModal();
        api.navigate(entry.url);
      };
      body.appendChild(item);
    });
  });
}

function openPinSettingsModal() {
  const enabled = appState.settings.appLockEnabled;
  openModal(enabled ? 'Manage App Lock PIN' : 'Set App Lock PIN', 'pin', (body) => {
    const field = document.createElement('div');
    field.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = enabled ? 'Enter Current PIN to disable' : 'Choose a 4–8 digit PIN';
    const input = document.createElement('input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.maxLength = 8;
    input.placeholder = '••••';
    field.appendChild(lbl);
    field.appendChild(input);
    body.appendChild(field);
    const btn = document.createElement('button');
    btn.className = enabled ? 'danger-btn full' : 'primary-btn full';
    btn.textContent = enabled ? 'Disable App Lock' : 'Enable App Lock';
    btn.onclick = async () => {
      const pin = input.value.trim();
      const res = enabled ? await api.disablePin(pin) : await api.setPin(pin);
      if (res.ok) {
        closeModal();
        showToast(enabled ? 'App Lock disabled' : 'App Lock enabled');
      } else {
        showToast(res.error || 'Failed');
      }
    };
    body.appendChild(btn);
  });
}

function openSettingsModal() {
  const s = appState.settings;
  openModal('TurboBrowser Settings', 'settings', (body) => {
    const addToggle = (label, sub, checked, onChange) => {
      const row = document.createElement('div');
      row.className = 'setting-row';
      const left = document.createElement('div');
      const lEl = document.createElement('div');
      lEl.className = 'label';
      lEl.textContent = label;
      const sEl = document.createElement('div');
      sEl.className = 'sub';
      sEl.textContent = sub;
      left.appendChild(lEl);
      left.appendChild(sEl);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(checked);
      cb.onchange = () => onChange(cb.checked);
      row.appendChild(left);
      row.appendChild(cb);
      body.appendChild(row);
    };

    const addAction = (label, sub, btnText, onClick) => {
      const row = document.createElement('div');
      row.className = 'setting-row';
      const left = document.createElement('div');
      const lEl = document.createElement('div');
      lEl.className = 'label';
      lEl.textContent = label;
      const sEl = document.createElement('div');
      sEl.className = 'sub';
      sEl.textContent = sub;
      left.appendChild(lEl);
      left.appendChild(sEl);
      const btn = document.createElement('button');
      btn.className = 'secondary-btn';
      btn.textContent = btnText;
      btn.onclick = onClick;
      row.appendChild(left);
      row.appendChild(btn);
      body.appendChild(row);
    };

    addAction('Account Spaces', 'Add, rename, clear cookies, or delete spaces', 'Manage', openManageSpacesModal);
    addAction('Add Website Shortcut', 'Pin a site to any account space', 'Add', () => openSiteModal(null, appState.accountGroups[0]?.id));
    addAction('Downloads', `${(appState.downloads || []).length} files tracked`, 'Open', openDownloadsModal);
    addAction('Bookmarks', `${appState.bookmarks.length} saved pages`, 'Open', () => openEntriesModal('Bookmarks', appState.bookmarks, false));
    addAction('History', `${appState.history.length} recent pages`, 'Open', () => openEntriesModal('History', appState.history, true));

    addToggle(
      'Ad & Tracker Shield',
      `Blocks 60+ ad/tracker networks (${appState.adsBlockedCount || 0} blocked this session)`,
      s.adBlockEnabled,
      (v) => api.updateSettings({ adBlockEnabled: v })
    );
    addToggle('Pop-up Blocker', 'Block unwanted pop-up windows', s.popupBlockEnabled, (v) => api.updateSettings({ popupBlockEnabled: v }));
    addToggle('Keep Background Tabs Live', 'Receive WhatsApp / Gmail / OTP updates in background', s.backgroundKeepAlive, (v) => {
      api.updateSettings({ backgroundKeepAlive: v });
      showToast('Restart app to apply to existing tabs');
    });
    addToggle('Default Desktop Mode', 'Load full desktop sites on new tabs', s.desktopModeDefault, (v) => api.updateSettings({ desktopModeDefault: v }));

    addAction('App Lock (PIN)', s.appLockEnabled ? 'Enabled — asked on app launch' : 'Protect TurboBrowser with a PIN', s.appLockEnabled ? 'Manage' : 'Set PIN', openPinSettingsModal);

    const themeRow = document.createElement('div');
    themeRow.className = 'field';
    const themeLbl = document.createElement('label');
    themeLbl.textContent = 'Home Wallpaper Theme';
    const themeSel = document.createElement('select');
    [
      ['aurora', 'Midnight Aurora'],
      ['cosmic', 'Deep Cosmic'],
      ['ocean', 'Ocean Glass'],
      ['carbon', 'Carbon Minimal']
    ].forEach(([val, text]) => {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = text;
      themeSel.appendChild(o);
    });
    themeSel.value = s.homeTheme || 'aurora';
    themeSel.onchange = () => api.updateSettings({ homeTheme: themeSel.value });
    themeRow.appendChild(themeLbl);
    themeRow.appendChild(themeSel);
    body.appendChild(themeRow);

    const engRow = document.createElement('div');
    engRow.className = 'field';
    const engLbl = document.createElement('label');
    engLbl.textContent = 'Search Engine';
    const engSel = document.createElement('select');
    [
      ['https://www.google.com/search?q=', 'Google'],
      ['https://duckduckgo.com/?q=', 'DuckDuckGo'],
      ['https://www.bing.com/search?q=', 'Bing']
    ].forEach(([val, text]) => {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = text;
      engSel.appendChild(o);
    });
    engSel.value = s.searchEngineUrl;
    engSel.onchange = () => api.updateSettings({ searchEngineUrl: engSel.value });
    engRow.appendChild(engLbl);
    engRow.appendChild(engSel);
    body.appendChild(engRow);

    addAction('Restore Default Home', 'Reset default Account 1/2/3/Other shortcuts', 'Reset', async () => {
      await api.resetHome();
      closeModal();
      showToast('Default Home restored');
    });
  });
}

function renderLock() {
  const locked = Boolean(appState && appState.isLocked);
  el('lockOverlay').classList.toggle('hidden', !locked);
  if (locked) {
    setTimeout(() => el('lockPinInput').focus(), 40);
  }
}

function renderAll(state) {
  appState = state;
  renderTopBar();
  renderHome();
  renderErrorScreen();
  renderRecents();
  renderLock();
  if (modalOpen && activeModalType === 'downloads') {
    renderDownloadsModalBody(el('modalBody'));
  }
}

async function handleShortcutAction(action) {
  if (!appState) return;
  switch (action) {
    case 'new-tab':
      if (recentsOpen) closeRecents();
      api.createTab({ url: '', isIncognito: false });
      break;
    case 'new-private-tab':
      if (recentsOpen) closeRecents();
      api.createTab({ url: '', isIncognito: true });
      break;
    case 'toggle-recents':
      if (recentsOpen) closeRecents();
      else openRecents();
      break;
    case 'close-tab': {
      const active = getActiveTab();
      if (active) api.closeTab(active.id);
      break;
    }
    case 'focus-url':
      if (recentsOpen) closeRecents();
      el('urlInput').focus();
      el('urlInput').select();
      break;
    case 'open-find':
      openFindBar();
      break;
    case 'open-downloads':
      if (recentsOpen) closeRecents();
      openDownloadsModal();
      break;
    case 'open-history':
      if (recentsOpen) closeRecents();
      openEntriesModal('History', appState.history, true);
      break;
    case 'open-bookmarks':
      if (recentsOpen) closeRecents();
      openEntriesModal('Bookmarks', appState.bookmarks, false);
      break;
    case 'reload':
      api.reload();
      break;
    case 'back':
      api.goBack();
      break;
    case 'forward':
      api.goForward();
      break;
    case 'toggle-fullscreen':
      api.toggleFullscreen();
      break;
    case 'zoom-in': {
      const pct = await api.zoomTab('in');
      showToast(`Zoom ${pct}%`);
      break;
    }
    case 'zoom-out': {
      const pct = await api.zoomTab('out');
      showToast(`Zoom ${pct}%`);
      break;
    }
    case 'zoom-reset': {
      const pct = await api.zoomTab('reset');
      showToast(`Zoom ${pct}%`);
      break;
    }
    case 'toggle-mute': {
      const muted = await api.toggleMuteTab();
      showToast(muted ? 'Tab muted' : 'Tab unmuted');
      break;
    }
    case 'next-tab':
    case 'prev-tab': {
      if (appState.tabs.length <= 1) break;
      const cur = Math.max(0, appState.activeIndex);
      const next = action === 'next-tab'
        ? (cur + 1) % appState.tabs.length
        : (cur - 1 + appState.tabs.length) % appState.tabs.length;
      api.switchTab(appState.tabs[next].id, true);
      break;
    }
    case 'escape':
      if (modalOpen) closeModal();
      else if (recentsOpen) closeRecents();
      else if (findOpen) closeFindBar();
      break;
    default:
      break;
  }
}

// Wire Static Controls
el('btnBack').onclick = () => api.goBack();
el('btnForward').onclick = () => api.goForward();
el('btnReload').onclick = () => api.reload();
el('btnHome').onclick = () => {
  if (recentsOpen) closeRecents();
  if (modalOpen) closeModal();
  api.toggleHome();
};
el('btnNewTab').onclick = () => {
  if (recentsOpen) closeRecents();
  api.createTab({ url: '', isIncognito: false });
};
el('btnTabs').onclick = () => (recentsOpen ? closeRecents() : openRecents());
el('btnSettings').onclick = openSettingsModal;
el('btnDownloads').onclick = openDownloadsModal;
el('btnFind').onclick = () => (findOpen ? closeFindBar() : openFindBar());
el('btnShield').onclick = async () => {
  const next = !appState.settings.adBlockEnabled;
  await api.updateSettings({ adBlockEnabled: next });
  showToast(next ? 'Ad & Tracker Shield ON' : 'Ad Shield paused');
};
el('btnHomeEdit').onclick = () => {
  homeEditMode = !homeEditMode;
  renderHome();
  showToast(homeEditMode ? 'Edit Mode ON — click any app to edit or remove' : 'Edit Mode OFF');
};
el('btnBookmark').onclick = async () => {
  const saved = await api.toggleBookmark();
  showToast(saved ? 'Saved to Bookmarks' : 'Removed from Bookmarks');
};
el('btnDesktopToggle').onclick = async () => {
  const isDesk = await api.toggleDesktopMode();
  showToast(isDesk ? 'Desktop view ON' : 'Mobile view ON');
};

// Error page buttons
el('btnErrorRetry').onclick = () => api.reload();
el('btnErrorHome').onclick = () => api.toggleHome();

// Find bar controls
el('findInput').addEventListener('input', (e) => {
  const q = e.target.value;
  if (!q.trim()) {
    el('findCount').textContent = '0 / 0';
    api.stopFindInPage();
    return;
  }
  api.findInPage(q, { forward: true, findNext: false });
});
el('findInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    api.findInPage(e.target.value, { forward: !e.shiftKey, findNext: true });
  } else if (e.key === 'Escape') {
    closeFindBar();
  }
});
el('btnFindPrev').onclick = () => api.findInPage(el('findInput').value, { forward: false, findNext: true });
el('btnFindNext').onclick = () => api.findInPage(el('findInput').value, { forward: true, findNext: true });
el('btnFindClose').onclick = closeFindBar;

el('urlInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const val = e.target.value.trim();
    if (!val) return;
    if (recentsOpen) closeRecents();
    api.navigate(val);
    e.target.blur();
  }
});

// Recents controls
el('btnRecentsDone').onclick = closeRecents;
el('btnRecentsNew').onclick = () => {
  closeRecents();
  api.createTab({ url: '', isIncognito: false });
};
el('btnRecentsPrivate').onclick = () => {
  closeRecents();
  api.createTab({ url: '', isIncognito: true });
};
el('btnRecentsCloseAll').onclick = () => {
  api.closeAllTabs();
  closeRecents();
  showToast('All tabs closed');
};
el('cbLiveMode').addEventListener('change', async (e) => {
  const checked = e.target.checked;
  await api.updateSettings({ recentsLiveMode: checked });
  if (checked) {
    await api.refreshThumbnails();
    startLiveTimerIfNeeded();
    showToast('Live previews ON');
  } else {
    stopLiveTimer();
    showToast('Live previews OFF');
  }
});

el('recentsMiniStrip').addEventListener('scroll', () => {
  if (isSyncingRecents || !recentsOpen) return;
  const strip = el('recentsMiniStrip');
  const center = strip.scrollLeft + strip.clientWidth / 2;
  let bestIdx = focusedRecentsIdx;
  let bestDist = Infinity;
  Array.from(strip.children).forEach((child, idx) => {
    const c = child.offsetLeft + child.offsetWidth / 2;
    const d = Math.abs(c - center);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = idx;
    }
  });
  if (bestIdx !== focusedRecentsIdx) {
    focusedRecentsIdx = bestIdx;
    updateMiniActive();
    const big = el('recentsCarousel').children[bestIdx];
    if (big) {
      isSyncingRecents = true;
      big.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      setTimeout(() => {
        isSyncingRecents = false;
      }, 120);
    }
  }
});

el('modalCloseBtn').onclick = closeModal;
el('modalBackdrop').addEventListener('click', (e) => {
  if (e.target === el('modalBackdrop')) closeModal();
});

const tryUnlock = async () => {
  const pin = el('lockPinInput').value.trim();
  const res = await api.unlock(pin);
  if (!res.ok) {
    el('lockMessage').textContent = res.error || 'Incorrect PIN';
    el('lockMessage').style.color = '#f87171';
    el('lockPinInput').value = '';
  } else {
    el('lockMessage').textContent = 'Enter your PIN to continue';
    el('lockMessage').style.color = '#94a3b8';
    el('lockPinInput').value = '';
  }
};
el('btnUnlock').onclick = tryUnlock;
el('lockPinInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') tryUnlock();
});

// Keyboard shortcuts when renderer has focus
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;

  if (ctrl && !e.shiftKey && key === 't') {
    e.preventDefault();
    handleShortcutAction('new-tab');
  } else if (ctrl && e.shiftKey && key === 'n') {
    e.preventDefault();
    handleShortcutAction('new-private-tab');
  } else if (ctrl && e.shiftKey && key === 't') {
    e.preventDefault();
    handleShortcutAction('toggle-recents');
  } else if (ctrl && !e.shiftKey && key === 'w') {
    e.preventDefault();
    handleShortcutAction('close-tab');
  } else if (ctrl && !e.shiftKey && key === 'l') {
    e.preventDefault();
    handleShortcutAction('focus-url');
  } else if (ctrl && !e.shiftKey && key === 'f') {
    e.preventDefault();
    handleShortcutAction('open-find');
  } else if (ctrl && !e.shiftKey && key === 'j') {
    e.preventDefault();
    handleShortcutAction('open-downloads');
  } else if (ctrl && !e.shiftKey && key === 'h') {
    e.preventDefault();
    handleShortcutAction('open-history');
  } else if (ctrl && !e.shiftKey && key === 'b') {
    e.preventDefault();
    handleShortcutAction('open-bookmarks');
  } else if (ctrl && !e.shiftKey && key === 'r') {
    e.preventDefault();
    handleShortcutAction('reload');
  } else if (key === 'f5') {
    e.preventDefault();
    handleShortcutAction('reload');
  } else if (key === 'f11') {
    e.preventDefault();
    handleShortcutAction('toggle-fullscreen');
  } else if (ctrl && (key === '=' || key === '+')) {
    e.preventDefault();
    handleShortcutAction('zoom-in');
  } else if (ctrl && key === '-') {
    e.preventDefault();
    handleShortcutAction('zoom-out');
  } else if (ctrl && key === '0') {
    e.preventDefault();
    handleShortcutAction('zoom-reset');
  } else if (ctrl && !e.shiftKey && key === 'm') {
    e.preventDefault();
    handleShortcutAction('toggle-mute');
  } else if (ctrl && key === 'tab') {
    e.preventDefault();
    handleShortcutAction(e.shiftKey ? 'prev-tab' : 'next-tab');
  } else if (e.altKey && e.key === 'ArrowLeft') {
    e.preventDefault();
    handleShortcutAction('back');
  } else if (e.altKey && e.key === 'ArrowRight') {
    e.preventDefault();
    handleShortcutAction('forward');
  } else if (e.key === 'Escape') {
    handleShortcutAction('escape');
  }
});

// Boot
api.onState(renderAll);
api.onToast(showToast);
api.onShortcut(handleShortcutAction);
api.onFindResult((res) => {
  const total = res.matches || 0;
  const active = total > 0 ? res.activeMatchOrdinal || 1 : 0;
  el('findCount').textContent = `${active} / ${total}`;
});
api.getState().then(renderAll);

'use strict';

const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  session,
  shell,
  nativeImage,
  Menu,
  clipboard
} = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const TOP_BAR_HEIGHT = 52;
const FIND_BAR_HEIGHT = 44;
const STORE_FILENAME = 'turbobrowser-store.json';

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const AD_HOST_PATTERNS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'adservice.google.',
  'adsafeprotected.com',
  'adnxs.com',
  'advertising.com',
  'taboola.com',
  'outbrain.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'exoclick.com',
  'mgid.com',
  'criteo.com',
  'criteo.net',
  'scorecardresearch.com',
  'quantserve.com',
  'zedo.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'moatads.com',
  'amazon-adsystem.com',
  'media.net',
  'pagead2.googlesyndication.com',
  'ad.doubleclick.net',
  'static.ads-twitter.com',
  'connect.facebook.net/en_US/fbevents.js',
  'analytics.tiktok.com',
  'ads.yahoo.com',
  'ads.linkedin.com',
  'bat.bing.com',
  'hotjar.com',
  'clarity.ms',
  'doubleverify.com',
  'casalemedia.com',
  'indexww.com',
  'adform.net',
  'revcontent.com',
  'yieldmo.com',
  'sharethrough.com',
  'smartadserver.com',
  'bidswitch.net',
  'demdex.net',
  'krxd.net',
  'bluekai.com',
  'eyeota.net',
  'mathtag.com',
  'rlcdn.com',
  'tapad.com',
  'branch.io',
  'appsflyer.com',
  'adjust.com',
  'mixpanel.com',
  'segment.io',
  'newrelic.com',
  'coinhive.com',
  'coin-hive.com',
  'jsecoin.com',
  'adsterra.com',
  'hilltopads.net',
  'clickadu.com',
  'trafficjunky.com',
  'juicyads.com'
];

const DEFAULT_GROUPS = [
  { id: 'grp-account-1', name: 'Account 1', colorHex: '#0EA5E9', profileId: 'acct_profile_1', isOther: false },
  { id: 'grp-account-2', name: 'Account 2', colorHex: '#D946EF', profileId: 'acct_profile_2', isOther: false },
  { id: 'grp-account-3', name: 'Account 3', colorHex: '#22C55E', profileId: 'acct_profile_3', isOther: false },
  { id: 'grp-other', name: 'Other', colorHex: '#F59E0B', profileId: 'default', isOther: true }
];

const DEFAULT_SITES = [
  { id: 'site-a1-youtube', name: 'YouTube', url: 'https://www.youtube.com', profileId: 'acct_profile_1', profileLabel: 'Account 1', groupId: 'grp-account-1' },
  { id: 'site-a1-instagram', name: 'Instagram', url: 'https://www.instagram.com', profileId: 'acct_profile_1', profileLabel: 'Account 1', groupId: 'grp-account-1' },
  { id: 'site-a1-facebook', name: 'Facebook', url: 'https://www.facebook.com', profileId: 'acct_profile_1', profileLabel: 'Account 1', groupId: 'grp-account-1' },
  { id: 'site-a1-whatsapp', name: 'WhatsApp', url: 'https://web.whatsapp.com', profileId: 'acct_profile_1', profileLabel: 'Account 1', groupId: 'grp-account-1' },
  { id: 'site-a1-telegram', name: 'Telegram', url: 'https://web.telegram.org', profileId: 'acct_profile_1', profileLabel: 'Account 1', groupId: 'grp-account-1' },
  { id: 'site-a2-github', name: 'GitHub', url: 'https://github.com', profileId: 'acct_profile_2', profileLabel: 'Account 2', groupId: 'grp-account-2' },
  { id: 'site-a2-vercel', name: 'Vercel', url: 'https://vercel.com', profileId: 'acct_profile_2', profileLabel: 'Account 2', groupId: 'grp-account-2' },
  { id: 'site-a2-netlify', name: 'Netlify', url: 'https://www.netlify.com', profileId: 'acct_profile_2', profileLabel: 'Account 2', groupId: 'grp-account-2' },
  { id: 'site-a2-render', name: 'Render', url: 'https://render.com', profileId: 'acct_profile_2', profileLabel: 'Account 2', groupId: 'grp-account-2' },
  { id: 'site-a2-aistudio', name: 'AI Studio', url: 'https://aistudio.google.com', profileId: 'acct_profile_2', profileLabel: 'Account 2', groupId: 'grp-account-2' },
  { id: 'site-a3-gmail', name: 'Gmail', url: 'https://mail.google.com', profileId: 'acct_profile_3', profileLabel: 'Account 3', groupId: 'grp-account-3' },
  { id: 'site-a3-drive', name: 'Drive', url: 'https://drive.google.com', profileId: 'acct_profile_3', profileLabel: 'Account 3', groupId: 'grp-account-3' },
  { id: 'site-a3-docs', name: 'Docs', url: 'https://docs.google.com', profileId: 'acct_profile_3', profileLabel: 'Account 3', groupId: 'grp-account-3' },
  { id: 'site-a3-calendar', name: 'Calendar', url: 'https://calendar.google.com', profileId: 'acct_profile_3', profileLabel: 'Account 3', groupId: 'grp-account-3' },
  { id: 'site-a3-maps', name: 'Maps', url: 'https://maps.google.com', profileId: 'acct_profile_3', profileLabel: 'Account 3', groupId: 'grp-account-3' },
  { id: 'site-other-google', name: 'Google', url: 'https://www.google.com', profileId: 'default', profileLabel: '', groupId: 'grp-other' },
  { id: 'site-other-wikipedia', name: 'Wikipedia', url: 'https://www.wikipedia.org', profileId: 'default', profileLabel: '', groupId: 'grp-other' },
  { id: 'site-other-discord', name: 'Discord', url: 'https://discord.com/app', profileId: 'default', profileLabel: '', groupId: 'grp-other' },
  { id: 'site-other-reddit', name: 'Reddit', url: 'https://www.reddit.com', profileId: 'default', profileLabel: '', groupId: 'grp-other' },
  { id: 'site-other-cricbuzz', name: 'Cricbuzz', url: 'https://www.cricbuzz.com', profileId: 'default', profileLabel: '', groupId: 'grp-other' }
];

const VALID_THEMES = new Set(['aurora', 'cosmic', 'ocean', 'carbon']);

let mainWindow = null;
let store = null;
let storePath = '';
let tabs = [];
let activeTabId = null;
let isOverlayOpen = false;
let isFindBarOpen = false;
let isHtmlFullscreen = false;
let isSessionUnlocked = true;
let adsBlockedCount = 0;
let emitBlockedTimer = null;

const configuredPartitions = new Set();
const downloads = [];
const downloadItems = new Map();

// Prevent duplicate TurboBrowser instances on Windows
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function safeProfileId(raw) {
  const cleaned = String(raw || 'default')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return cleaned || 'default';
}

function isAllowedWebUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  if (raw === 'about:blank') return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeExternalUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  return /^mailto:/i.test(raw) || /^tel:/i.test(raw);
}

function resolveInputToUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return 'https://www.google.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(trimmed)) return `http://${trimmed}`;
  if (trimmed.includes('.') && !trimmed.includes(' ')) return `https://${trimmed}`;
  const engine = (store && store.settings && store.settings.searchEngineUrl) || 'https://www.google.com/search?q=';
  return engine + encodeURIComponent(trimmed);
}

function hostOf(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function emitToast(message) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('turbo:toast', String(message || ''));
}

function emitShortcut(action) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('turbo:shortcut', String(action || ''));
}

function defaultStore() {
  return {
    settings: {
      searchEngineUrl: 'https://www.google.com/search?q=',
      adBlockEnabled: true,
      popupBlockEnabled: true,
      backgroundKeepAlive: true,
      desktopModeDefault: true,
      recentsLiveMode: false,
      homeTheme: 'aurora',
      appLockEnabled: false,
      appLockSalt: '',
      appLockHash: ''
    },
    accountGroups: JSON.parse(JSON.stringify(DEFAULT_GROUPS)),
    quickSites: JSON.parse(JSON.stringify(DEFAULT_SITES)),
    bookmarks: [],
    history: [],
    downloadsHistory: [],
    savedTabs: [],
    savedActiveIndex: 0
  };
}

function loadStore() {
  storePath = path.join(app.getPath('userData'), STORE_FILENAME);
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      const base = defaultStore();
      const loadedSettings = { ...base.settings, ...(parsed.settings || {}) };
      if (!VALID_THEMES.has(loadedSettings.homeTheme)) {
        loadedSettings.homeTheme = 'aurora';
      }
      return {
        settings: loadedSettings,
        accountGroups: Array.isArray(parsed.accountGroups) ? parsed.accountGroups : base.accountGroups,
        quickSites: Array.isArray(parsed.quickSites) ? parsed.quickSites : base.quickSites,
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
        downloadsHistory: Array.isArray(parsed.downloadsHistory) ? parsed.downloadsHistory : [],
        savedTabs: Array.isArray(parsed.savedTabs) ? parsed.savedTabs : [],
        savedActiveIndex: typeof parsed.savedActiveIndex === 'number' ? parsed.savedActiveIndex : 0
      };
    }
  } catch {
    // Fallback cleanly to default store
  }
  const initial = defaultStore();
  saveStore(initial);
  return initial;
}

function saveStore(target = store) {
  if (!storePath || !target) return;
  try {
    const tmpPath = `${storePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(target, null, 2), 'utf8');
    fs.renameSync(tmpPath, storePath);
  } catch {
    // Ignore transient write failures
  }
}

function hashPin(pin, saltHex) {
  return crypto.scryptSync(String(pin), saltHex, 32).toString('hex');
}

function verifyPin(pin) {
  if (!store.settings.appLockSalt || !store.settings.appLockHash) return false;
  try {
    const computed = Buffer.from(hashPin(pin, store.settings.appLockSalt), 'hex');
    const saved = Buffer.from(store.settings.appLockHash, 'hex');
    if (computed.length !== saved.length) return false;
    return crypto.timingSafeEqual(computed, saved);
  } catch {
    return false;
  }
}

function isAdUrl(url) {
  const lower = String(url || '').toLowerCase();
  return AD_HOST_PATTERNS.some((pattern) => lower.includes(pattern));
}

function scheduleBlockedEmit() {
  if (emitBlockedTimer) return;
  emitBlockedTimer = setTimeout(() => {
    emitBlockedTimer = null;
    emitState();
  }, 600);
}

function persistDownloadsHistory() {
  store.downloadsHistory = downloads
    .filter((d) => d.state === 'completed' || d.state === 'cancelled' || d.state === 'interrupted')
    .slice(0, 40)
    .map((d) => ({
      id: d.id,
      filename: d.filename,
      url: d.url,
      savePath: d.savePath,
      receivedBytes: d.receivedBytes,
      totalBytes: d.totalBytes,
      state: d.state,
      isPaused: false,
      startedAt: d.startedAt
    }));
  saveStore();
}

function attachDownloadListener(ses) {
  ses.on('will-download', (_event, item) => {
    const id = crypto.randomUUID();
    const record = {
      id,
      filename: item.getFilename() || 'download',
      url: item.getURL() || '',
      savePath: item.getSavePath() || '',
      receivedBytes: 0,
      totalBytes: item.getTotalBytes() || 0,
      state: 'progressing',
      isPaused: false,
      startedAt: Date.now()
    };

    downloads.unshift(record);
    downloadItems.set(id, item);
    if (downloads.length > 60) {
      const removed = downloads.pop();
      if (removed) downloadItems.delete(removed.id);
    }

    emitToast(`Downloading ${record.filename}...`);
    emitState();

    item.on('updated', (_e, state) => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes();
      record.savePath = item.getSavePath() || record.savePath;
      record.isPaused = item.isPaused();
      record.state = state === 'interrupted' ? 'interrupted' : 'progressing';
      emitState();
    });

    item.once('done', (_e, state) => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes() || record.receivedBytes;
      record.savePath = item.getSavePath() || record.savePath;
      record.isPaused = false;
      record.state = state;
      downloadItems.delete(id);
      persistDownloadsHistory();
      if (state === 'completed') {
        emitToast(`Downloaded ${record.filename}`);
      } else if (state === 'cancelled') {
        emitToast(`Cancelled ${record.filename}`);
      }
      emitState();
    });
  });
}

function ensureSessionConfigured(partitionName) {
  if (configuredPartitions.has(partitionName)) return session.fromPartition(partitionName);
  configuredPartitions.add(partitionName);
  const ses = session.fromPartition(partitionName);

  ses.webRequest.onBeforeRequest((details, callback) => {
    if (store.settings.adBlockEnabled && details.resourceType !== 'mainFrame') {
      if (isAdUrl(details.url)) {
        adsBlockedCount += 1;
        scheduleBlockedEmit();
        callback({ cancel: true });
        return;
      }
    }
    callback({ cancel: false });
  });

  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allow = ['notifications', 'media', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write'];
    callback(allow.includes(permission));
  });

  attachDownloadListener(ses);
  return ses;
}

function serializeTab(tab) {
  const effectiveUrl = tab.url || tab.pendingUrl || '';
  const wc = tab.view && !tab.view.webContents.isDestroyed() ? tab.view.webContents : null;
  return {
    id: tab.id,
    title: tab.title || (effectiveUrl ? hostOf(effectiveUrl) : tab.isIncognito ? 'Private Tab' : 'New Tab'),
    url: effectiveUrl,
    showingHome: tab.showingHome,
    isIncognito: tab.isIncognito,
    profileId: tab.profileId,
    profileLabel: tab.profileLabel,
    isDesktopMode: tab.isDesktopMode,
    isLoading: tab.isLoading,
    isMuted: wc ? wc.isAudioMuted() : Boolean(tab.isMuted),
    isAudible: wc ? wc.isCurrentlyAudible() : false,
    zoomLevel: tab.zoomLevel || 0,
    loadError: tab.loadError || '',
    canGoBack: wc ? wc.navigationHistory.canGoBack() : false,
    canGoForward: wc ? wc.navigationHistory.canGoForward() : false,
    favicon: tab.favicon || '',
    thumbnail: tab.thumbnail || ''
  };
}

function getPublicState() {
  const activeDownloadsCount = downloads.filter((d) => d.state === 'progressing').length;
  return {
    tabs: tabs.map(serializeTab),
    activeTabId,
    activeIndex: tabs.findIndex((t) => t.id === activeTabId),
    accountGroups: store.accountGroups,
    quickSites: store.quickSites,
    bookmarks: store.bookmarks,
    history: store.history,
    downloads: downloads.slice(0, 40),
    activeDownloadsCount,
    adsBlockedCount,
    isHtmlFullscreen,
    settings: {
      searchEngineUrl: store.settings.searchEngineUrl,
      adBlockEnabled: store.settings.adBlockEnabled,
      popupBlockEnabled: store.settings.popupBlockEnabled,
      backgroundKeepAlive: store.settings.backgroundKeepAlive,
      desktopModeDefault: store.settings.desktopModeDefault,
      recentsLiveMode: store.settings.recentsLiveMode,
      homeTheme: store.settings.homeTheme || 'aurora',
      appLockEnabled: Boolean(store.settings.appLockEnabled && store.settings.appLockHash)
    },
    isLocked: Boolean(store.settings.appLockEnabled && store.settings.appLockHash && !isSessionUnlocked),
    isOverlayOpen
  };
}

function emitState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('turbo:state', getPublicState());
}

function persistTabs() {
  const saved = [];
  let mappedActive = 0;
  for (const tab of tabs) {
    if (tab.isIncognito) continue;
    const effectiveUrl = tab.url || tab.pendingUrl || '';
    if (tab.id === activeTabId) {
      mappedActive = saved.length;
    }
    saved.push({
      id: tab.id,
      title: tab.title || '',
      url: effectiveUrl,
      profileId: tab.profileId,
      profileLabel: tab.profileLabel,
      isDesktopMode: tab.isDesktopMode,
      showingHome: tab.showingHome,
      zoomLevel: tab.zoomLevel || 0
    });
  }
  store.savedTabs = saved;
  store.savedActiveIndex = saved.length ? Math.max(0, Math.min(mappedActive, saved.length - 1)) : 0;
  saveStore();
}

function addHistoryEntry(title, url) {
  if (!isAllowedWebUrl(url) || url === 'about:blank') return;
  store.history = store.history.filter((h) => h.url !== url);
  store.history.unshift({
    title: title || hostOf(url) || url,
    url,
    timestamp: Date.now()
  });
  if (store.history.length > 200) {
    store.history = store.history.slice(0, 200);
  }
  saveStore();
}

function getActiveTab() {
  return tabs.find((t) => t.id === activeTabId) || null;
}

function syncViewBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const contentBounds = mainWindow.getContentBounds();
  const topOffset = isHtmlFullscreen ? 0 : TOP_BAR_HEIGHT + (isFindBarOpen ? FIND_BAR_HEIGHT : 0);
  const width = Math.max(0, contentBounds.width);
  const height = Math.max(0, contentBounds.height - topOffset);
  const locked = Boolean(store.settings.appLockEnabled && store.settings.appLockHash && !isSessionUnlocked);

  for (const tab of tabs) {
    if (!tab.view) continue;
    const shouldShow =
      tab.id === activeTabId &&
      !tab.showingHome &&
      !tab.loadError &&
      Boolean(tab.url || tab.pendingUrl) &&
      !isOverlayOpen &&
      !locked;

    if (shouldShow) {
      tab.view.setBounds({ x: 0, y: topOffset, width, height });
      tab.view.setVisible(true);
    } else {
      tab.view.setVisible(false);
    }
  }
}

async function captureTabThumbnail(tab) {
  if (!tab || !tab.view || tab.view.webContents.isDestroyed()) return '';
  if (!tab.url || tab.url === 'about:blank' || tab.loadError) return '';
  try {
    const img = await tab.view.webContents.capturePage();
    if (!img || img.isEmpty()) return tab.thumbnail || '';
    const resized = img.resize({ width: 420, quality: 'good' });
    const dataUrl = `data:image/jpeg;base64,${resized.toJPEG(72).toString('base64')}`;
    tab.thumbnail = dataUrl;
    return dataUrl;
  } catch {
    return tab.thumbnail || '';
  }
}

function buildContextMenu(tab, params) {
  const wc = tab.view.webContents;
  const template = [];

  if (params.linkURL && isAllowedWebUrl(params.linkURL)) {
    template.push(
      {
        label: 'Open Link in New Tab',
        click: () =>
          createTab({
            url: params.linkURL,
            isIncognito: tab.isIncognito,
            profileId: tab.profileId,
            profileLabel: tab.profileLabel,
            isDesktopMode: tab.isDesktopMode,
            switchToTab: false
          })
      },
      {
        label: 'Open Link in Private Tab',
        click: () =>
          createTab({
            url: params.linkURL,
            isIncognito: true,
            profileId: tab.profileId,
            profileLabel: 'Private',
            isDesktopMode: tab.isDesktopMode,
            switchToTab: true
          })
      },
      {
        label: 'Copy Link Address',
        click: () => {
          clipboard.writeText(params.linkURL);
          emitToast('Link copied');
        }
      },
      { type: 'separator' }
    );
  }

  if (params.mediaType === 'image' && params.srcURL) {
    template.push(
      {
        label: 'Open Image in New Tab',
        click: () => {
          if (isAllowedWebUrl(params.srcURL)) {
            createTab({
              url: params.srcURL,
              isIncognito: tab.isIncognito,
              profileId: tab.profileId,
              profileLabel: tab.profileLabel,
              switchToTab: true
            });
          }
        }
      },
      {
        label: 'Save Image As...',
        click: () => {
          wc.downloadURL(params.srcURL);
        }
      },
      {
        label: 'Copy Image Address',
        click: () => {
          clipboard.writeText(params.srcURL);
          emitToast('Image URL copied');
        }
      },
      { type: 'separator' }
    );
  }

  if (params.isEditable) {
    template.push(
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'selectAll' },
      { type: 'separator' }
    );
  } else if (params.selectionText) {
    template.push(
      { role: 'copy' },
      {
        label: `Search for "${params.selectionText.slice(0, 24)}${params.selectionText.length > 24 ? '...' : ''}"`,
        click: () =>
          createTab({
            url: resolveInputToUrl(params.selectionText),
            isIncognito: tab.isIncognito,
            profileId: tab.profileId,
            profileLabel: tab.profileLabel,
            switchToTab: true
          })
      },
      { type: 'separator' }
    );
  }

  template.push(
    {
      label: 'Back',
      enabled: wc.navigationHistory.canGoBack(),
      click: () => wc.navigationHistory.goBack()
    },
    {
      label: 'Forward',
      enabled: wc.navigationHistory.canGoForward(),
      click: () => wc.navigationHistory.goForward()
    },
    {
      label: 'Reload',
      click: () => wc.reload()
    },
    { type: 'separator' },
    {
      label: wc.isAudioMuted() ? 'Unmute Tab' : 'Mute Tab',
      click: () => {
        const nextMuted = !wc.isAudioMuted();
        wc.setAudioMuted(nextMuted);
        tab.isMuted = nextMuted;
        emitState();
      }
    },
    {
      label: 'Copy Page URL',
      click: () => {
        clipboard.writeText(wc.getURL() || tab.url || '');
        emitToast('Page URL copied');
      }
    },
    {
      label: 'Open in External Browser',
      click: () => {
        const target = wc.getURL() || tab.url;
        if (isAllowedWebUrl(target)) {
          shell.openExternal(target).catch(() => {});
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Inspect Element',
      click: () => wc.inspectElement(params.x, params.y)
    }
  );

  return Menu.buildFromTemplate(template);
}

function forwardKeyboardShortcutsToRenderer(wc) {
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    const ctrl = input.control || input.meta;

    if (ctrl && !input.shift && key === 't') {
      event.preventDefault();
      emitShortcut('new-tab');
    } else if (ctrl && input.shift && key === 'n') {
      event.preventDefault();
      emitShortcut('new-private-tab');
    } else if (ctrl && input.shift && key === 't') {
      event.preventDefault();
      emitShortcut('toggle-recents');
    } else if (ctrl && !input.shift && key === 'w') {
      event.preventDefault();
      emitShortcut('close-tab');
    } else if (ctrl && !input.shift && key === 'l') {
      event.preventDefault();
      emitShortcut('focus-url');
    } else if (ctrl && !input.shift && key === 'f') {
      event.preventDefault();
      emitShortcut('open-find');
    } else if (ctrl && !input.shift && key === 'j') {
      event.preventDefault();
      emitShortcut('open-downloads');
    } else if (ctrl && !input.shift && key === 'h') {
      event.preventDefault();
      emitShortcut('open-history');
    } else if (ctrl && !input.shift && key === 'b') {
      event.preventDefault();
      emitShortcut('open-bookmarks');
    } else if (ctrl && !input.shift && key === 'r') {
      event.preventDefault();
      emitShortcut('reload');
    } else if (key === 'f5') {
      event.preventDefault();
      emitShortcut('reload');
    } else if (key === 'f11') {
      event.preventDefault();
      emitShortcut('toggle-fullscreen');
    } else if (ctrl && (key === '=' || key === '+')) {
      event.preventDefault();
      emitShortcut('zoom-in');
    } else if (ctrl && key === '-') {
      event.preventDefault();
      emitShortcut('zoom-out');
    } else if (ctrl && key === '0') {
      event.preventDefault();
      emitShortcut('zoom-reset');
    } else if (ctrl && !input.shift && key === 'm') {
      event.preventDefault();
      emitShortcut('toggle-mute');
    } else if (ctrl && key === 'tab') {
      event.preventDefault();
      emitShortcut(input.shift ? 'prev-tab' : 'next-tab');
    } else if (input.alt && key === 'arrowleft') {
      event.preventDefault();
      emitShortcut('back');
    } else if (input.alt && key === 'arrowright') {
      event.preventDefault();
      emitShortcut('forward');
    } else if (key === 'escape') {
      emitShortcut('escape');
    }
  });
}

function createTabWebView(tab) {
  const partitionName = tab.isIncognito
    ? `incognito-${tab.id}`
    : `persist:${safeProfileId(tab.profileId)}`;
  ensureSessionConfigured(partitionName);

  const view = new WebContentsView({
    webPreferences: {
      partition: partitionName,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: !store.settings.backgroundKeepAlive,
      spellcheck: true
    }
  });

  const wc = view.webContents;
  wc.setUserAgent(tab.isDesktopMode ? DESKTOP_UA : MOBILE_UA);
  if (tab.zoomLevel) {
    wc.setZoomLevel(tab.zoomLevel);
  }

  forwardKeyboardShortcutsToRenderer(wc);

  wc.on('context-menu', (_e, params) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    buildContextMenu(tab, params).popup({ window: mainWindow });
  });

  wc.on('did-start-loading', () => {
    tab.isLoading = true;
    emitState();
  });

  wc.on('did-stop-loading', () => {
    tab.isLoading = false;
    emitState();
    setTimeout(async () => {
      await captureTabThumbnail(tab);
      emitState();
    }, 350);
  });

  wc.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return; // Ignore aborted loads
    tab.isLoading = false;
    tab.loadError = `${errorDescription || 'Unable to load page'} (Code ${errorCode})`;
    if (validatedURL && isAllowedWebUrl(validatedURL)) {
      tab.url = validatedURL;
    }
    syncViewBounds();
    emitState();
  });

  wc.on('did-navigate', (_e, url) => {
    if (isAllowedWebUrl(url) && url !== 'about:blank') {
      tab.url = url;
      tab.loadError = '';
      if (!tab.isIncognito) {
        addHistoryEntry(tab.title, url);
        persistTabs();
      }
    }
    emitState();
  });

  wc.on('did-navigate-in-page', (_e, url, isMainFrame) => {
    if (isMainFrame && isAllowedWebUrl(url) && url !== 'about:blank') {
      tab.url = url;
      tab.loadError = '';
      if (!tab.isIncognito) persistTabs();
      emitState();
    }
  });

  wc.on('page-title-updated', (_e, title) => {
    const cleaned = String(title || '').trim();
    if (cleaned && cleaned !== 'about:blank') {
      tab.title = cleaned;
      if (!tab.isIncognito) persistTabs();
      emitState();
    }
  });

  wc.on('page-favicon-updated', (_e, favicons) => {
    if (Array.isArray(favicons) && favicons.length > 0 && isAllowedWebUrl(favicons[0])) {
      tab.favicon = favicons[0];
      emitState();
    }
  });

  wc.on('media-started-playing', () => emitState());
  wc.on('media-paused', () => emitState());

  wc.on('enter-html-full-screen', () => {
    isHtmlFullscreen = true;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(true);
    }
    syncViewBounds();
    emitState();
  });

  wc.on('leave-html-full-screen', () => {
    isHtmlFullscreen = false;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(false);
    }
    syncViewBounds();
    emitState();
  });

  wc.on('found-in-page', (_e, result) => {
    if (mainWindow && !mainWindow.isDestroyed() && tab.id === activeTabId) {
      mainWindow.webContents.send('turbo:find-result', {
        activeMatchOrdinal: result.activeMatchOrdinal || 0,
        matches: result.matches || 0,
        finalUpdate: Boolean(result.finalUpdate)
      });
    }
  });

  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
      return { action: 'deny' };
    }
    if (!isAllowedWebUrl(url)) {
      return { action: 'deny' };
    }
    if (store.settings.popupBlockEnabled && disposition === 'new-window') {
      emitToast('Pop-up blocked');
      return { action: 'deny' };
    }
    createTab({
      url,
      isIncognito: tab.isIncognito,
      profileId: tab.profileId,
      profileLabel: tab.profileLabel,
      isDesktopMode: tab.isDesktopMode,
      switchToTab: true
    });
    return { action: 'deny' };
  });

  wc.on('will-navigate', (event, url) => {
    if (isSafeExternalUrl(url)) {
      event.preventDefault();
      shell.openExternal(url).catch(() => {});
      return;
    }
    if (!isAllowedWebUrl(url)) {
      event.preventDefault();
    }
  });

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.contentView.addChildView(view);
  }
  view.setVisible(false);
  tab.view = view;
  return view;
}

function ensureTabLoaded(tab) {
  if (!tab) return;
  if (!tab.view) {
    createTabWebView(tab);
  }
  if (tab.pendingUrl && isAllowedWebUrl(tab.pendingUrl)) {
    const target = tab.pendingUrl;
    tab.pendingUrl = '';
    tab.url = target;
    tab.loadError = '';
    tab.view.webContents.loadURL(target).catch(() => {});
  }
}

function createTab(opts = {}) {
  const {
    id = crypto.randomUUID(),
    url = '',
    title = '',
    isIncognito = false,
    profileId = 'default',
    profileLabel = '',
    isDesktopMode = store.settings.desktopModeDefault,
    showingHome = null,
    switchToTab = true,
    loadImmediately = true,
    zoomLevel = 0
  } = opts;

  const hasUrl = Boolean(url && isAllowedWebUrl(url) && url !== 'about:blank');
  const tab = {
    id,
    title: title || (hasUrl ? hostOf(url) || 'Loading...' : isIncognito ? 'Private Tab' : 'New Tab'),
    url: hasUrl ? url : '',
    pendingUrl: hasUrl && !loadImmediately ? url : '',
    showingHome: showingHome !== null ? Boolean(showingHome) : !hasUrl,
    isIncognito: Boolean(isIncognito),
    profileId: safeProfileId(profileId),
    profileLabel: String(profileLabel || ''),
    isDesktopMode: Boolean(isDesktopMode),
    isLoading: false,
    isMuted: false,
    zoomLevel: typeof zoomLevel === 'number' ? zoomLevel : 0,
    loadError: '',
    favicon: '',
    thumbnail: '',
    view: null
  };

  tabs.push(tab);

  if (loadImmediately && hasUrl) {
    createTabWebView(tab);
    tab.view.webContents.loadURL(url).catch(() => {});
  } else if (loadImmediately && !isIncognito) {
    createTabWebView(tab);
  }

  if (switchToTab || !activeTabId) {
    activeTabId = tab.id;
    ensureTabLoaded(tab);
  }

  if (!isIncognito) persistTabs();
  syncViewBounds();
  emitState();
  return tab;
}

function switchTab(tabId) {
  const prev = getActiveTab();
  if (prev && prev.url && !prev.showingHome && !prev.loadError) {
    captureTabThumbnail(prev).catch(() => {});
  }
  const target = tabs.find((t) => t.id === tabId);
  if (!target) return;
  activeTabId = target.id;
  ensureTabLoaded(target);
  persistTabs();
  syncViewBounds();
  emitState();
}

function closeTab(tabId) {
  const idx = tabs.findIndex((t) => t.id === tabId);
  if (idx < 0) return;
  const [removed] = tabs.splice(idx, 1);
  if (removed.view) {
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.contentView.removeChildView(removed.view);
      }
      if (!removed.view.webContents.isDestroyed()) {
        removed.view.webContents.close();
      }
    } catch {
      // Ignore cleanup issues
    }
  }
  if (tabs.length === 0) {
    activeTabId = null;
    createTab({ url: '', switchToTab: true });
    return;
  }
  if (activeTabId === removed.id) {
    const nextIdx = Math.min(idx, tabs.length - 1);
    activeTabId = tabs[nextIdx].id;
    ensureTabLoaded(tabs[nextIdx]);
  }
  persistTabs();
  syncViewBounds();
  emitState();
}

function closeAllTabs() {
  for (const tab of tabs) {
    if (tab.view) {
      try {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.contentView.removeChildView(tab.view);
        }
        if (!tab.view.webContents.isDestroyed()) {
          tab.view.webContents.close();
        }
      } catch {
        // Ignore cleanup issues
      }
    }
  }
  tabs = [];
  activeTabId = null;
  createTab({ url: '', switchToTab: true });
  persistTabs();
}

function openShortcutSite(siteId) {
  const site = store.quickSites.find((s) => s.id === siteId);
  if (!site) return;
  const targetUrl = resolveInputToUrl(site.url);
  const group = store.accountGroups.find((g) => g.id === site.groupId);
  const resolvedProfile = safeProfileId(group ? group.profileId : site.profileId);
  const resolvedLabel = group && !group.isOther ? group.name : site.profileLabel || '';
  const active = getActiveTab();

  const canReuse =
    active &&
    !active.isIncognito &&
    !active.url &&
    !active.pendingUrl &&
    safeProfileId(active.profileId) === resolvedProfile;

  if (canReuse) {
    ensureTabLoaded(active);
    active.url = targetUrl;
    active.title = site.name || hostOf(targetUrl);
    active.showingHome = false;
    active.loadError = '';
    active.thumbnail = '';
    active.view.webContents.loadURL(targetUrl).catch(() => {});
    persistTabs();
    syncViewBounds();
    emitState();
  } else {
    createTab({
      url: targetUrl,
      title: site.name || hostOf(targetUrl),
      isIncognito: false,
      profileId: resolvedProfile,
      profileLabel: resolvedLabel,
      isDesktopMode: store.settings.desktopModeDefault,
      showingHome: false,
      switchToTab: true,
      loadImmediately: true
    });
  }
}

function restoreSavedTabs() {
  const list = store.savedTabs || [];
  if (!list.length) {
    createTab({ url: '', switchToTab: true });
    return;
  }
  const targetIdx = Math.max(0, Math.min(store.savedActiveIndex || 0, list.length - 1));
  list.forEach((item, idx) => {
    const isTarget = idx === targetIdx;
    const hasUrl = Boolean(item.url && isAllowedWebUrl(item.url) && item.url !== 'about:blank');
    createTab({
      id: item.id || crypto.randomUUID(),
      url: item.url || '',
      title: item.title || '',
      isIncognito: false,
      profileId: item.profileId || 'default',
      profileLabel: item.profileLabel || '',
      isDesktopMode: typeof item.isDesktopMode === 'boolean' ? item.isDesktopMode : store.settings.desktopModeDefault,
      showingHome: hasUrl ? Boolean(item.showingHome) : true,
      zoomLevel: typeof item.zoomLevel === 'number' ? item.zoomLevel : 0,
      switchToTab: isTarget,
      loadImmediately: isTarget && hasUrl
    });
  });
  activeTabId = tabs[targetIdx].id;
  syncViewBounds();
  emitState();
}

function registerIpc() {
  ipcMain.handle('turbo:get-state', () => getPublicState());

  ipcMain.handle('turbo:navigate', (_e, rawInput) => {
    const targetUrl = resolveInputToUrl(rawInput);
    const active = getActiveTab() || createTab({ url: '', switchToTab: true });
    ensureTabLoaded(active);
    active.url = targetUrl;
    active.title = hostOf(targetUrl) || targetUrl;
    active.showingHome = false;
    active.loadError = '';
    active.thumbnail = '';
    active.view.webContents.loadURL(targetUrl).catch(() => {});
    if (!active.isIncognito) persistTabs();
    syncViewBounds();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:open-site', (_e, siteId) => {
    openShortcutSite(siteId);
    return true;
  });

  ipcMain.handle('turbo:go-back', () => {
    const active = getActiveTab();
    if (!active) return;
    if (!active.showingHome && active.loadError) {
      active.loadError = '';
      active.showingHome = true;
      syncViewBounds();
      emitState();
      return;
    }
    if (!active.showingHome && active.view && active.view.webContents.navigationHistory.canGoBack()) {
      active.view.webContents.navigationHistory.goBack();
    } else if (!active.showingHome && (active.url || active.pendingUrl)) {
      captureTabThumbnail(active).finally(() => {
        active.showingHome = true;
        if (!active.isIncognito) persistTabs();
        syncViewBounds();
        emitState();
      });
    }
  });

  ipcMain.handle('turbo:go-forward', () => {
    const active = getActiveTab();
    if (active && !active.showingHome && active.view && active.view.webContents.navigationHistory.canGoForward()) {
      active.view.webContents.navigationHistory.goForward();
    }
  });

  ipcMain.handle('turbo:reload', () => {
    const active = getActiveTab();
    if (active && (active.url || active.pendingUrl)) {
      active.showingHome = false;
      active.loadError = '';
      ensureTabLoaded(active);
      if (active.view && !active.view.webContents.isDestroyed()) {
        if (active.view.webContents.getURL()) {
          active.view.webContents.reload();
        } else if (active.url) {
          active.view.webContents.loadURL(active.url).catch(() => {});
        }
      }
      syncViewBounds();
      emitState();
    }
  });

  ipcMain.handle('turbo:toggle-home', () => {
    const active = getActiveTab();
    if (!active) return;
    if (!active.showingHome) {
      captureTabThumbnail(active).finally(() => {
        active.showingHome = true;
        if (!active.isIncognito) persistTabs();
        syncViewBounds();
        emitState();
      });
    } else if (active.url || active.pendingUrl) {
      active.showingHome = false;
      ensureTabLoaded(active);
      if (!active.isIncognito) persistTabs();
      syncViewBounds();
      emitState();
    }
  });

  ipcMain.handle('turbo:create-tab', (_e, opts = {}) => {
    const profileId = opts.profileId || 'default';
    const profileLabel = opts.profileLabel || '';
    const isIncognito = Boolean(opts.isIncognito);
    const url = opts.url ? resolveInputToUrl(opts.url) : '';
    createTab({ url, isIncognito, profileId, profileLabel, switchToTab: true });
    return true;
  });

  ipcMain.handle('turbo:switch-tab', (_e, tabId, showWeb = true) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target) return false;
    if (showWeb && (target.url || target.pendingUrl)) {
      target.showingHome = false;
    }
    switchTab(tabId);
    return true;
  });

  ipcMain.handle('turbo:close-tab', (_e, tabId) => {
    closeTab(tabId);
    return true;
  });

  ipcMain.handle('turbo:close-all-tabs', () => {
    closeAllTabs();
    return true;
  });

  ipcMain.handle('turbo:toggle-desktop-mode', () => {
    const active = getActiveTab();
    if (!active) return false;
    active.isDesktopMode = !active.isDesktopMode;
    if (active.view) {
      active.view.webContents.setUserAgent(active.isDesktopMode ? DESKTOP_UA : MOBILE_UA);
      if (active.url) {
        active.view.webContents.reloadIgnoringCache();
      }
    }
    if (!active.isIncognito) persistTabs();
    emitState();
    return active.isDesktopMode;
  });

  ipcMain.handle('turbo:toggle-mute-tab', (_e, tabId) => {
    const target = tabId ? tabs.find((t) => t.id === tabId) : getActiveTab();
    if (!target) return false;
    const nextMuted = !(target.view && !target.view.webContents.isDestroyed() ? target.view.webContents.isAudioMuted() : target.isMuted);
    target.isMuted = nextMuted;
    if (target.view && !target.view.webContents.isDestroyed()) {
      target.view.webContents.setAudioMuted(nextMuted);
    }
    emitState();
    return nextMuted;
  });

  ipcMain.handle('turbo:zoom-tab', (_e, direction) => {
    const active = getActiveTab();
    if (!active || !active.view || active.view.webContents.isDestroyed()) return 100;
    let level = active.zoomLevel || 0;
    if (direction === 'in') level = Math.min(3, +(level + 0.5).toFixed(2));
    else if (direction === 'out') level = Math.max(-2, +(level - 0.5).toFixed(2));
    else level = 0;
    active.zoomLevel = level;
    active.view.webContents.setZoomLevel(level);
    if (!active.isIncognito) persistTabs();
    emitState();
    return Math.round(Math.pow(1.2, level) * 100);
  });

  ipcMain.handle('turbo:toggle-fullscreen', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    const next = !mainWindow.isFullScreen();
    isHtmlFullscreen = next;
    mainWindow.setFullScreen(next);
    syncViewBounds();
    emitState();
    return next;
  });

  ipcMain.handle('turbo:find-in-page', (_e, query, opts = {}) => {
    const active = getActiveTab();
    if (!active || !active.view || active.view.webContents.isDestroyed()) return false;
    const cleaned = String(query || '').trim();
    if (!cleaned) {
      active.view.webContents.stopFindInPage('clearSelection');
      return false;
    }
    active.view.webContents.findInPage(cleaned, {
      forward: opts.forward !== false,
      findNext: Boolean(opts.findNext)
    });
    return true;
  });

  ipcMain.handle('turbo:stop-find-in-page', () => {
    const active = getActiveTab();
    if (active && active.view && !active.view.webContents.isDestroyed()) {
      active.view.webContents.stopFindInPage('clearSelection');
    }
    return true;
  });

  ipcMain.handle('turbo:set-overlay-open', (_e, open) => {
    isOverlayOpen = Boolean(open);
    syncViewBounds();
    return true;
  });

  ipcMain.handle('turbo:set-find-open', (_e, open) => {
    isFindBarOpen = Boolean(open);
    syncViewBounds();
    return true;
  });

  ipcMain.handle('turbo:refresh-thumbnails', async () => {
    const targets = tabs.filter((t) => t.url && t.url !== 'about:blank' && !t.loadError);
    for (const tab of targets) {
      if (store.settings.recentsLiveMode) {
        ensureTabLoaded(tab);
      }
      await captureTabThumbnail(tab);
    }
    emitState();
    return true;
  });

  ipcMain.handle('turbo:download-action', async (_e, id, action) => {
    const record = downloads.find((d) => d.id === id);
    const liveItem = downloadItems.get(id);
    if (!record) return false;

    if (action === 'pause' && liveItem) {
      if (liveItem.isPaused()) liveItem.resume();
      else liveItem.pause();
      record.isPaused = liveItem.isPaused();
      emitState();
      return true;
    }
    if (action === 'cancel' && liveItem) {
      liveItem.cancel();
      return true;
    }
    if (action === 'open' && record.savePath && fs.existsSync(record.savePath)) {
      await shell.openPath(record.savePath);
      return true;
    }
    if (action === 'reveal' && record.savePath && fs.existsSync(record.savePath)) {
      shell.showItemInFolder(record.savePath);
      return true;
    }
    return false;
  });

  ipcMain.handle('turbo:clear-downloads', () => {
    for (let i = downloads.length - 1; i >= 0; i -= 1) {
      if (downloads[i].state !== 'progressing') {
        downloads.splice(i, 1);
      }
    }
    persistDownloadsHistory();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:open-downloads-folder', async () => {
    await shell.openPath(app.getPath('downloads'));
    return true;
  });

  ipcMain.handle('turbo:toggle-bookmark', () => {
    const active = getActiveTab();
    if (!active || !active.url || active.url === 'about:blank') return false;
    const existsIdx = store.bookmarks.findIndex((b) => b.url === active.url);
    let saved = false;
    if (existsIdx >= 0) {
      store.bookmarks.splice(existsIdx, 1);
      saved = false;
    } else {
      store.bookmarks.unshift({
        title: active.title || hostOf(active.url) || active.url,
        url: active.url,
        timestamp: Date.now()
      });
      saved = true;
    }
    saveStore();
    emitState();
    return saved;
  });

  ipcMain.handle('turbo:clear-history', () => {
    store.history = [];
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:save-group', (_e, groupData) => {
    const name = String(groupData?.name || '').trim();
    const colorHex = String(groupData?.colorHex || '#0EA5E9').trim();
    if (!name) return false;
    if (groupData.id) {
      store.accountGroups = store.accountGroups.map((g) =>
        g.id === groupData.id ? { ...g, name, colorHex } : g
      );
      store.quickSites = store.quickSites.map((s) =>
        s.groupId === groupData.id ? { ...s, profileLabel: name } : s
      );
    } else {
      const id = `grp-${crypto.randomUUID().slice(0, 8)}`;
      const profileId = `acct_${crypto.randomUUID().slice(0, 8)}`;
      store.accountGroups.push({ id, name, colorHex, profileId, isOther: false });
    }
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:delete-group', (_e, groupId) => {
    store.accountGroups = store.accountGroups.filter((g) => g.id !== groupId);
    store.quickSites = store.quickSites.filter((s) => s.groupId !== groupId);
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:clear-group-cookies', async (_e, groupId) => {
    const group = store.accountGroups.find((g) => g.id === groupId);
    if (!group) return false;
    const partitionName = `persist:${safeProfileId(group.profileId)}`;
    try {
      const ses = session.fromPartition(partitionName);
      await ses.clearStorageData({ storages: ['cookies', 'localstorage', 'cachestorage', 'indexdb'] });
      await ses.clearCache();
      emitToast(`Cleared session for ${group.name}`);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('turbo:save-site', (_e, siteData) => {
    const name = String(siteData?.name || '').trim();
    const rawUrl = String(siteData?.url || '').trim();
    const groupId = String(siteData?.groupId || '').trim();
    if (!name || !rawUrl) return false;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const group = store.accountGroups.find((g) => g.id === groupId) || store.accountGroups[0];
    if (!group) return false;

    if (siteData.id) {
      store.quickSites = store.quickSites.map((s) =>
        s.id === siteData.id
          ? {
              ...s,
              name,
              url: normalizedUrl,
              groupId: group.id,
              profileId: group.profileId,
              profileLabel: group.isOther ? '' : group.name
            }
          : s
      );
    } else {
      store.quickSites.push({
        id: `site-${crypto.randomUUID().slice(0, 8)}`,
        name,
        url: normalizedUrl,
        groupId: group.id,
        profileId: group.profileId,
        profileLabel: group.isOther ? '' : group.name
      });
    }
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:delete-site', (_e, siteId) => {
    store.quickSites = store.quickSites.filter((s) => s.id !== siteId);
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:reorder-group-sites', (_e, groupId, orderedIds) => {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) return false;
    const indices = [];
    store.quickSites.forEach((s, i) => {
      if (s.groupId === groupId) indices.push(i);
    });
    if (indices.length <= 1) return false;
    const byId = new Map(indices.map((i) => [store.quickSites[i].id, store.quickSites[i]]));
    const reordered = [];
    for (const id of orderedIds) {
      if (byId.has(id)) {
        reordered.push(byId.get(id));
        byId.delete(id);
      }
    }
    for (const leftover of byId.values()) reordered.push(leftover);
    indices.forEach((targetIdx, i) => {
      store.quickSites[targetIdx] = reordered[i];
    });
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:update-settings', (_e, partial = {}) => {
    const allowedKeys = [
      'searchEngineUrl',
      'adBlockEnabled',
      'popupBlockEnabled',
      'backgroundKeepAlive',
      'desktopModeDefault',
      'recentsLiveMode',
      'homeTheme'
    ];
    for (const key of allowedKeys) {
      if (key in partial) {
        if (key === 'homeTheme' && !VALID_THEMES.has(partial[key])) continue;
        store.settings[key] = partial[key];
      }
    }
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:reset-home', () => {
    store.accountGroups = JSON.parse(JSON.stringify(DEFAULT_GROUPS));
    store.quickSites = JSON.parse(JSON.stringify(DEFAULT_SITES));
    saveStore();
    emitState();
    return true;
  });

  ipcMain.handle('turbo:set-pin', (_e, pin) => {
    const cleaned = String(pin || '').trim();
    if (!/^\d{4,8}$/.test(cleaned)) return { ok: false, error: 'PIN must be 4–8 digits.' };
    const salt = crypto.randomBytes(16).toString('hex');
    store.settings.appLockSalt = salt;
    store.settings.appLockHash = hashPin(cleaned, salt);
    store.settings.appLockEnabled = true;
    isSessionUnlocked = true;
    saveStore();
    emitState();
    return { ok: true };
  });

  ipcMain.handle('turbo:disable-pin', (_e, currentPin) => {
    if (!verifyPin(currentPin)) return { ok: false, error: 'Incorrect PIN.' };
    store.settings.appLockEnabled = false;
    store.settings.appLockSalt = '';
    store.settings.appLockHash = '';
    isSessionUnlocked = true;
    saveStore();
    emitState();
    return { ok: true };
  });

  ipcMain.handle('turbo:unlock', (_e, pin) => {
    if (!verifyPin(pin)) return { ok: false, error: 'Incorrect PIN. Try again.' };
    isSessionUnlocked = true;
    syncViewBounds();
    emitState();
    return { ok: true };
  });
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;

  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 820,
    minHeight: 560,
    title: 'TurboBrowser',
    backgroundColor: '#0B1120',
    icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('resize', syncViewBounds);
  mainWindow.on('maximize', syncViewBounds);
  mainWindow.on('unmaximize', syncViewBounds);
  mainWindow.on('enter-full-screen', syncViewBounds);
  mainWindow.on('leave-full-screen', () => {
    if (isHtmlFullscreen) {
      isHtmlFullscreen = false;
      emitState();
    }
    syncViewBounds();
  });

  mainWindow.on('close', () => {
    persistTabs();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('did-finish-load', () => {
    if (tabs.length === 0) {
      restoreSavedTabs();
    } else {
      syncViewBounds();
      emitState();
    }
  });
}

if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
    store = loadStore();
    if (Array.isArray(store.downloadsHistory)) {
      downloads.push(...store.downloadsHistory.slice(0, 40));
    }
    isSessionUnlocked = !(store.settings.appLockEnabled && store.settings.appLockHash);
    registerIpc();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('before-quit', () => {
    persistTabs();
    persistDownloadsHistory();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

// Keep unused reference lint-safe
void escapeHtml;

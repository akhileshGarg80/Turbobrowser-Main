'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('turboAPI', {
  getState: () => ipcRenderer.invoke('turbo:get-state'),
  onState: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('turbo:state', listener);
    return () => ipcRenderer.removeListener('turbo:state', listener);
  },
  onFindResult: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('turbo:find-result', listener);
    return () => ipcRenderer.removeListener('turbo:find-result', listener);
  },
  onToast: (callback) => {
    const listener = (_event, message) => callback(message);
    ipcRenderer.on('turbo:toast', listener);
    return () => ipcRenderer.removeListener('turbo:toast', listener);
  },
  onShortcut: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('turbo:shortcut', listener);
    return () => ipcRenderer.removeListener('turbo:shortcut', listener);
  },

  navigate: (input) => ipcRenderer.invoke('turbo:navigate', input),
  openSite: (siteId) => ipcRenderer.invoke('turbo:open-site', siteId),
  goBack: () => ipcRenderer.invoke('turbo:go-back'),
  goForward: () => ipcRenderer.invoke('turbo:go-forward'),
  reload: () => ipcRenderer.invoke('turbo:reload'),
  toggleHome: () => ipcRenderer.invoke('turbo:toggle-home'),

  createTab: (opts) => ipcRenderer.invoke('turbo:create-tab', opts),
  switchTab: (tabId, showWeb = true) => ipcRenderer.invoke('turbo:switch-tab', tabId, showWeb),
  closeTab: (tabId) => ipcRenderer.invoke('turbo:close-tab', tabId),
  closeAllTabs: () => ipcRenderer.invoke('turbo:close-all-tabs'),
  toggleDesktopMode: () => ipcRenderer.invoke('turbo:toggle-desktop-mode'),
  toggleMuteTab: (tabId) => ipcRenderer.invoke('turbo:toggle-mute-tab', tabId),
  zoomTab: (direction) => ipcRenderer.invoke('turbo:zoom-tab', direction),
  toggleFullscreen: () => ipcRenderer.invoke('turbo:toggle-fullscreen'),

  findInPage: (query, opts) => ipcRenderer.invoke('turbo:find-in-page', query, opts),
  stopFindInPage: () => ipcRenderer.invoke('turbo:stop-find-in-page'),

  setOverlayOpen: (open) => ipcRenderer.invoke('turbo:set-overlay-open', open),
  setFindBarOpen: (open) => ipcRenderer.invoke('turbo:set-find-open', open),
  refreshThumbnails: () => ipcRenderer.invoke('turbo:refresh-thumbnails'),

  downloadAction: (id, action) => ipcRenderer.invoke('turbo:download-action', id, action),
  clearDownloads: () => ipcRenderer.invoke('turbo:clear-downloads'),
  openDownloadsFolder: () => ipcRenderer.invoke('turbo:open-downloads-folder'),

  toggleBookmark: () => ipcRenderer.invoke('turbo:toggle-bookmark'),
  clearHistory: () => ipcRenderer.invoke('turbo:clear-history'),

  saveGroup: (groupData) => ipcRenderer.invoke('turbo:save-group', groupData),
  deleteGroup: (groupId) => ipcRenderer.invoke('turbo:delete-group', groupId),
  clearGroupCookies: (groupId) => ipcRenderer.invoke('turbo:clear-group-cookies', groupId),
  saveSite: (siteData) => ipcRenderer.invoke('turbo:save-site', siteData),
  deleteSite: (siteId) => ipcRenderer.invoke('turbo:delete-site', siteId),
  reorderGroupSites: (groupId, orderedIds) => ipcRenderer.invoke('turbo:reorder-group-sites', groupId, orderedIds),

  updateSettings: (partial) => ipcRenderer.invoke('turbo:update-settings', partial),
  resetHome: () => ipcRenderer.invoke('turbo:reset-home'),

  setPin: (pin) => ipcRenderer.invoke('turbo:set-pin', pin),
  disablePin: (currentPin) => ipcRenderer.invoke('turbo:disable-pin', currentPin),
  unlock: (pin) => ipcRenderer.invoke('turbo:unlock', pin)
});

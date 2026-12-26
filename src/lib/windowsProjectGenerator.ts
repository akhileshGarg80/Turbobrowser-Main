import JSZip from 'jszip';
import type { AccountGroup, BrowserConfig, QuickSite } from '../types/browser';
import { DEFAULT_ACCOUNT_GROUPS, SEARCH_ENGINES } from './browserUtils';

import windowsWorkflowRaw from '../../.github/workflows/build-windows-exe.yml?raw';
import windowsPkgRaw from '../../windows-desktop/package.json?raw';
import windowsReadmeRaw from '../../windows-desktop/README.md?raw';
import windowsMainRaw from '../../windows-desktop/src/main.js?raw';
import windowsPreloadRaw from '../../windows-desktop/src/preload.js?raw';
import windowsHtmlRaw from '../../windows-desktop/src/renderer/index.html?raw';
import windowsCssRaw from '../../windows-desktop/src/renderer/styles.css?raw';
import windowsAppJsRaw from '../../windows-desktop/src/renderer/app.js?raw';
import windowsIconSvgRaw from '../../windows-desktop/assets/icon.svg?raw';
import windowsIconPngUrl from '../../windows-desktop/assets/icon.png?url';

function syncWindowsMainJs(
  source: string,
  config: BrowserConfig,
  sites: QuickSite[],
  groups: AccountGroup[]
): string {
  const safeGroups = groups.length > 0 ? groups : DEFAULT_ACCOUNT_GROUPS;
  const groupsLiteral = JSON.stringify(
    safeGroups.map((g) => ({
      id: g.id,
      name: g.name,
      colorHex: g.color || '#0EA5E9',
      profileId: g.profileId || 'default',
      isOther: Boolean(g.isOther),
    })),
    null,
    2
  );

  const sitesLiteral = JSON.stringify(
    sites.map((s, idx) => ({
      id: s.id || `site-${idx + 1}`,
      name: s.name,
      url: s.url,
      profileId: s.profileId || 'default',
      profileLabel: s.profileLabel || '',
      groupId: s.groupId || safeGroups[0].id,
    })),
    null,
    2
  );

  let updated = source.replace(
    /const DEFAULT_GROUPS = \[[\s\S]*?\];/,
    `const DEFAULT_GROUPS = ${groupsLiteral};`
  );

  updated = updated.replace(
    /const DEFAULT_SITES = \[[\s\S]*?\];/,
    `const DEFAULT_SITES = ${sitesLiteral};`
  );

  const searchBase = SEARCH_ENGINES[config.searchEngine].baseUrl;
  updated = updated
    .replace(
      /searchEngineUrl:\s*'[^']*'/,
      `searchEngineUrl: '${searchBase}'`
    )
    .replace(
      /adBlockEnabled:\s*(true|false)/,
      `adBlockEnabled: ${Boolean(config.adBlockEnabled)}`
    )
    .replace(
      /popupBlockEnabled:\s*(true|false)/,
      `popupBlockEnabled: ${Boolean(config.popupBlockEnabled)}`
    )
    .replace(
      /backgroundKeepAlive:\s*(true|false)/,
      `backgroundKeepAlive: ${Boolean(config.backgroundPlayEnabled)}`
    )
    .replace(
      /desktopModeDefault:\s*(true|false)/,
      `desktopModeDefault: ${Boolean(config.desktopModeDefault)}`
    );

  return updated;
}

export async function downloadWindowsProjectZip(
  config: BrowserConfig,
  sites: QuickSite[],
  groups: AccountGroup[] = DEFAULT_ACCOUNT_GROUPS
): Promise<string> {
  const zip = new JSZip();
  const appName = config.appName.trim() || 'TurboBrowser';
  const safeSlug = appName.replace(/[^a-zA-Z0-9_-]/g, '') || 'TurboBrowser';

  const syncedMainJs = syncWindowsMainJs(windowsMainRaw, config, sites, groups);

  zip.file('.github/workflows/build-windows-exe.yml', windowsWorkflowRaw);
  zip.file('windows-desktop/package.json', windowsPkgRaw);
  zip.file('windows-desktop/README.md', windowsReadmeRaw);
  zip.file('windows-desktop/src/main.js', syncedMainJs);
  zip.file('windows-desktop/src/preload.js', windowsPreloadRaw);
  zip.file('windows-desktop/src/renderer/index.html', windowsHtmlRaw);
  zip.file('windows-desktop/src/renderer/styles.css', windowsCssRaw);
  zip.file('windows-desktop/src/renderer/app.js', windowsAppJsRaw);
  zip.file('windows-desktop/assets/icon.svg', windowsIconSvgRaw);

  const iconRes = await fetch(windowsIconPngUrl);
  if (iconRes.ok) {
    const iconBytes = await iconRes.arrayBuffer();
    zip.file('windows-desktop/assets/icon.png', iconBytes);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `${safeSlug}-Windows-EXE-Project.zip`;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}

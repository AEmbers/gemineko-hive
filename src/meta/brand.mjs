/**
 * @file Gemineko Hive · 基米窝 全局品牌元信息、分层版权声明与 GitHub 生态单点数据源
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const META_DIR = dirname(fileURLToPath(import.meta.url));
const PKG_PATH = resolve(META_DIR, '..', '..', 'package.json');

function readPackageVersion() {
  try {
    const raw = JSON.parse(readFileSync(PKG_PATH, 'utf8'));
    const ver = String(raw?.version || '').trim();
    return ver || '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export const BRAND_VERSION = readPackageVersion();

export const BRAND_META = Object.freeze({
  engineName: 'Gemineko Hive',
  engineCnName: '基米窝',
  version: BRAND_VERSION,
  author: Object.freeze({
    name: 'AEmbers',
    url: 'https://github.com/AEmbers',
  }),
  repoSlug: 'AEmbers/gemineko-hive',
  repoUrl: 'https://github.com/AEmbers/gemineko-hive',
  releasesUrl: 'https://github.com/AEmbers/gemineko-hive/releases',
  registryRawUrl: 'https://raw.githubusercontent.com/AEmbers/gemineko-hive/main/themes/registry.json',
  widgetRegistryRawUrl: 'https://raw.githubusercontent.com/AEmbers/gemineko-hive/main/widgets/registry.json',
  submitThemeUrl: 'https://github.com/AEmbers/gemineko-hive/issues/new?template=theme-submission.yml&labels=theme-submission',
  authoringDocUrl: 'https://github.com/AEmbers/gemineko-hive/blob/main/docs/THEME_AUTHORING.md',
  license: Object.freeze({
    code: 'MITNC-1.0',
    codeSpdx: 'LicenseRef-MITNC-1.0',
    artwork: 'CC BY-NC-SA 4.0',
  }),
  sponsor: Object.freeze({
    afdianUrl: 'https://ifdian.net/a/sophialin',
    customUrl: 'https://github.com/AEmbers/gemineko-hive#sponsor-and-custom',
    qqGroup: '973540084',
    qqGroupJoinUrl: 'https://qm.qq.com/cgi-bin/qm/qr?k=yUbn43XguR85hfnMKskHkLtX-Qqc3gnq&jump_from=webapi&authKey=U086wq5ZkuuLZBSteM/hA34rCOlhFPh6DK84aOgg+1HCbAM7JsWioRirUZJb27MZ',
    qq: '1262190593',
    email: '1262190593@qq.com',
  }),
  copyrightLine: 'Powered by Gemineko Hive · by AEmbers (Code: MITNC-1.0 · Artwork: CC BY-NC-SA 4.0)',
});

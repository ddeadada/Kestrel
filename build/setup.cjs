// Run from the project root after electron-builder --win dir --x64.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { version, build } = require('../package.json');
const out = path.resolve(__dirname, '../dist-clean');
const root = path.join(out, 'win-unpacked');
const app = 'resources/app/';
const pty = app + 'node_modules/node-pty/';
const meta = require(path.join(root, app, 'package.json'));
if (!meta.kestrelPublic || meta.version !== version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw Error('Expected a public Kestrel build with the current version');
}

// Explicit runtime files only. Do not copy entire working directories or profiles.
const files = [
  'Kestrel.exe', 'chrome_100_percent.pak', 'chrome_200_percent.pak', 'd3dcompiler_47.dll',
  'ffmpeg.dll', 'icudtl.dat', 'libEGL.dll', 'libGLESv2.dll', 'LICENSE.electron.txt',
  'LICENSES.chromium.html', 'resources.pak', 'snapshot_blob.bin', 'v8_context_snapshot.bin',
  'version', 'vk_swiftshader_icd.json', 'vk_swiftshader.dll', 'vulkan-1.dll',
  app + 'package.json', pty + 'package.json', pty + 'LICENSE',
  ...build.files.filter(f => /^server\/[\w-]+\.mjs$/.test(f)).map(f => app + f),
];
function include(folder, pattern) {
  for (const entry of fs.readdirSync(path.join(root, folder), {recursive:true, withFileTypes:true})) {
    if (entry.isSymbolicLink()) throw Error('Unexpected symlink in ' + folder);
    if (entry.isFile() && pattern.test(entry.name)) {
      files.push(path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll('\\','/'));
    }
  }
}
include('locales', /\.pak$/);
include(app + 'electron', /^(?:main|terminal|preload)\.cjs$/);
include(app + 'dist', /\.(?:html|css|js|svg|png|woff2?|ttf)$/);
include(pty + 'lib', /^(?!.*\.test\.js$).*\.js$/);
include(pty + 'prebuilds/win32-x64', /\.(?:exe|node|dll)$/);
for (const required of [app+'dist/index.html', app+'electron/main.cjs', app+'server/index.mjs',
  pty+'prebuilds/win32-x64/conpty.node', 'locales/ru.pak']) {
  if (!files.includes(required)) throw Error('Missing ' + required);
}
const add = [], remove = [], dirs = new Set();
let size = 0, last;
for (const file of files.sort()) {
  if (!/^[\w./-]+$/.test(file) || file.split('/').some(s => s.startsWith('.'))) throw Error(file);
  const win = file.replaceAll('/', '\\');
  const stat = fs.lstatSync(path.join(root, win));
  if (!stat.isFile()) throw Error('Invalid payload file ' + file);
  size += stat.size;
  const dir = path.dirname(win);
  if (dir !== last) {
    add.push('SetOutPath "$INSTDIR' + (dir === '.' ? '' : '\\' + dir) + '"');
    for (let d = dir; d !== '.'; d = path.dirname(d)) dirs.add(d);
    last = dir;
  }
  add.push('File "..\\dist-clean\\win-unpacked\\' + win + '"');
  if (file !== 'Kestrel.exe') remove.push('Delete "$INSTDIR\\' + win + '"');
}
for (const dir of [...dirs].sort((a,b)=>b.length-a.length)) remove.push('RMDir "$INSTDIR\\' + dir + '"');
function write(file, lines) {
  fs.writeFileSync(path.join(out,file), '\ufeff' + lines.join('\r\n') + '\r\n');
}
write('version.nsh', ['!define VERSION "' + version + '"']);
write('kestrel-payload.nsh', ['!define APP_KB ' + Math.ceil(size/1024), ...add]);
write('kestrel-remove.nsh', remove);
console.log('Public Windows x64 payload:', files.length, 'files,', size, 'bytes');
const nsis = process.env.MAKENSIS || 'makensis.exe';
execFileSync(nsis, ['/V2', 'setup.nsi'], { cwd:__dirname, stdio:'inherit', windowsHide:true });

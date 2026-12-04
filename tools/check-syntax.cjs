const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Babel = require('@babel/standalone');
const root = path.resolve(__dirname, '..');
let checked = 0;
for (const directory of ['components', 'screens', 'lib', 'lib/vendor']) {
  for (const file of fs.readdirSync(path.join(root, directory))) {
    const full = path.join(root, directory, file);
    if (!fs.statSync(full).isFile()) continue;
    const source = fs.readFileSync(full, 'utf8');
    if (file.endsWith('.jsx')) Babel.transform(source, { presets:['react'], filename:file });
    else if (file.endsWith('.js')) new vm.Script(source, { filename:file });
    else continue;
    checked++;
  }
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (/\bsrc=/.test(match[1])) {
    const src = match[1].match(/\bsrc="([^"]+)"/)?.[1];
    if (src && !/^https?:/.test(src) && !fs.existsSync(path.join(root, src))) throw new Error('Missing script: '+src);
    continue;
  }
  if (/text\/babel/.test(match[1])) Babel.transform(match[2], { presets:['react'] });
  else new vm.Script(match[2]);
  checked++;
}
console.log(`Syntax and script references passed for ${checked} sources.`);

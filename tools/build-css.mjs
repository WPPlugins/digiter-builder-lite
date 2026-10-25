// Development only. npm install --no-save css-tree@3.2.1
// No Node or build dependencies are required on a WordPress installation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const css = await import(process.env.DIGIBL_CSS_TREE || 'css-tree');
const root = path.resolve(process.argv[2] || new URL('..', import.meta.url).pathname);
const source = fs.readFileSync(path.join(root, 'assets/frontend.css'), 'utf8');
const ast = css.parse(source);
const rules = [];
function visit(list, wrappers = []) {
  list.forEach(node => {
    if (node.type === 'Rule' && node.prelude?.type === 'SelectorList') {
      const alternatives = [];
      node.prelude.children.forEach(selector => {
        const required = [];
        // Classes inside :not/:is/:where/:has are not unconditional requirements.
        selector.children.forEach(part => {
          if (part.type === 'ClassSelector' && part.name.startsWith('dbs-')) required.push(part.name);
        });
        alternatives.push([...new Set(required)]);
      });
      let text = css.generate(node);
      for (const wrapper of [...wrappers].reverse()) text = wrapper + '{' + text + '}';
      rules.push({ css: text, any: alternatives });
    } else if (node.type === 'Atrule' && /^(media|supports|layer|container)$/.test(node.name) && node.block) {
      visit(node.block.children, [...wrappers, '@' + node.name + (node.prelude ? ' ' + css.generate(node.prelude) : '')]);
    } else if (node.type !== 'Comment') {
      // Keyframes, unknown constructs and future syntax are kept conservatively.
      let text = css.generate(node);
      for (const wrapper of [...wrappers].reverse()) text = wrapper + '{' + text + '}';
      rules.push({ css: text, any: [[]] });
    }
  });
}
visit(ast.children);
const dynamic = ['dbs-lightbox','dbs-close-control','dbs-close-icon','dbs-interaction-error','dbs-quiz-passed','dbs-quiz-failed','dbs-poll-results','dbs-will-reveal','dbs-revealed'];
const manifest = { version: 1, source: crypto.createHash('sha256').update(source).digest('hex'), dynamic, rules };
fs.writeFileSync(path.join(root, 'data/frontend-css.json'), JSON.stringify(manifest));
console.log(JSON.stringify({ rules: rules.length, sourceBytes: Buffer.byteLength(source) }));

// 'hill:Vaishali (ancient city)' -> { tag: 'hill', wiki: 'Vaishali (ancient city)', name: 'Vaishali' }
export function parsePlace(s) {
  const i = s.indexOf(':');
  const wiki = s.slice(i + 1);
  const name = wiki.replace(/\s*\(.*\)$/, '').replace(/,.*$/, '');
  return { tag: s.slice(0, i), wiki, name };
}

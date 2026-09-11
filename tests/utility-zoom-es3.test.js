const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const host = fs.readFileSync(path.join(__dirname, '../host/index.jsx'), 'utf8');

// ECMA-262 Edition 3 section 7.8.5: an unescaped slash ends the literal,
// including inside a RegExp character class. Modern engines relax this rule.
function es3RegularExpression(literal) {
  assert.equal(literal[0], '/');
  let end = 1;
  for (; end < literal.length; end++) {
    if (literal.charCodeAt(end) === 92) { end++; continue; }
    if (literal[end] === '/') break;
  }
  const pattern = literal.slice(1, end);
  const flags = literal.slice(end + 1);
  if (!/^[gim]*$/.test(flags)) throw new SyntaxError('Unescaped slash terminated an ES3 regular expression');
  return new RegExp(pattern, flags);
}

test('pixel-aspect ratio literal compiles with the ExtendScript ES3 delimiter grammar', () => {
  const literal = host.match(/var pair = text\.match\((\/[^\r\n]+)\);/)[1];
  const expression = es3RegularExpression(literal);
  assert.deepEqual(expression.exec('4/3').slice(1), ['4', '3']);
  assert.deepEqual(expression.exec('4:3').slice(1), ['4', '3']);
});

test('metadata pixel-aspect literal compiles with the ExtendScript ES3 delimiter grammar', () => {
  const literal = host.match(/var parMatch = videoInfo\.match\((\/[^\r\n]+)\);/)[1];
  const expression = es3RegularExpression(literal);
  assert.equal(expression.exec('2560 x 1440 (4/3)')[1], '4/3');
  assert.equal(expression.exec('2560 x 1440 (1.0)')[1], '1.0');
});

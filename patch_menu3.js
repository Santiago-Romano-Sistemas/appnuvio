const fs = require('fs');
const path = 'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/app/m/[slug]/PublicMenuClient.tsx';

let lines = fs.readFileSync(path, 'utf8').split('\n');

function checkLine(lineNum, expected) {
  const actual = (lines[lineNum - 1] || '').trim();
  const ok = actual.includes(expected);
  if (!ok) console.log(`WARN L${lineNum}: expected "${expected}", got "${actual}"`);
  return ok;
}

function replaceLines(start, end, newContent) {
  lines.splice(start - 1, end - start + 1, ...newContent.split('\n'));
}

// ── 1. CartDrawer: overlay+drawer combined (responsive) ──
// Find the return statement in CartDrawer (before the main component)
let returnLine = -1;
for (let i = 0; i < 200; i++) { // CartDrawer is in first ~200 lines
  if (lines[i].includes('return (') && lines[i+1] && lines[i+1].includes('<>')) {
    returnLine = i + 1; // 1-indexed
    break;
  }
}

if (returnLine > 0) {
  // Find the overlay div end (/>)
  let overlayEnd = returnLine + 3;
  for (let i = returnLine; i < returnLine + 15; i++) {
    if (lines[i] && lines[i].includes('/>') && lines[i-1] && lines[i-1].includes('onClick={onClose}')) {
      overlayEnd = i + 1;
      break;
    }
  }

  // Find the drawer div line (fixed inset-x-0 bottom-0)
  let drawerLine = overlayEnd + 1;
  for (let i = overlayEnd; i < overlayEnd + 5; i++) {
    if (lines[i] && lines[i].includes('fixed inset-x-0 bottom-0')) {
      drawerLine = i + 1;
      break;
    }
  }

  console.log(`CartDrawer return at L${returnLine}, overlay ends L${overlayEnd}, drawer at L${drawerLine}`);
  console.log('  returnLine:', lines[returnLine-1] && lines[returnLine-1].trim());
  console.log('  overlayEnd:', lines[overlayEnd-1] && lines[overlayEnd-1].trim());
  console.log('  drawerLine:', lines[drawerLine-1] && lines[drawerLine-1].trim());

  // Replace from return ( to drawer div (inclusive)
  const newOpen = [
    '  return (',
    '    <div',
    '      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center md:p-4"',
    '      onClick={onClose}',
    '    >',
    '      <div',
    '        className={`w-full md:max-w-md max-h-[85vh] flex flex-col rounded-t-2xl md:rounded-2xl border-t md:border ${cardBg} ${textMain} shadow-2xl`}',
    '        onClick={(e) => e.stopPropagation()}',
    '      >',
  ].join('\n');
  replaceLines(returnLine, drawerLine, newOpen);
  console.log('OK CartDrawer open');

  // Now find and replace the closing </> with </div>
  // After replacing, line numbers shifted - find <>  closing
  for (let i = 190; i < 210; i++) {
    if (lines[i] && lines[i].trim() === '</>') {
      lines[i] = lines[i].replace('</>', '</div>');
      console.log('OK CartDrawer closing at L' + (i+1));
      break;
    }
  }
}

// ── 2. max-w-3xl → max-w-5xl ──
let maxWCount = 0;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('max-w-3xl')) {
    lines[i] = lines[i].replace('max-w-3xl', 'max-w-5xl');
    maxWCount++;
  }
}
console.log('OK max-w-3xl → max-w-5xl x' + maxWCount);

// ── 3. grid-cols-2 → add lg:grid-cols-3 ──
let gridCount = 0;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('grid grid-cols-1 sm:grid-cols-2 gap-2 p-3')) {
    lines[i] = lines[i].replace(
      'grid grid-cols-1 sm:grid-cols-2 gap-2 p-3',
      'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3'
    );
    gridCount++;
  }
}
console.log('OK grid lg:grid-cols-3 x' + gridCount);

fs.writeFileSync(path, lines.join('\n'), 'utf8');
console.log('\nFile written. Lines:', lines.length);

const fs = require('fs');
const filePath = 'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/app/m/[slug]/PublicMenuClient.tsx';

let content = fs.readFileSync(filePath, 'utf8');

// ── Simple string replacements (no template literals) ──

const simple = [
  // 1. Taller product cards
  ['className="flex min-h-27"',
   'className="flex min-h-36"'],

  // 2. Product name: bigger + bold
  ['className="font-semibold text-sm leading-snug">{p.name}</span>',
   'className="font-bold text-base leading-snug">{p.name}</span>'],

  // 3. Oferta badge: solid red, visible
  ['className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 shrink-0"',
   'className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold bg-red-500 text-white shrink-0 shadow-sm"'],

  // 4. Price: much bigger
  ['<span className="font-bold text-sm">{priceLabel}</span>',
   '<span className="font-bold text-xl">{priceLabel}</span>'],

  // 5. Add button: bigger (h-8 w-8 → h-10 w-10)
  ['className="h-8 w-8 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-500/30 transition-all active:scale-90 shrink-0"',
   'className="h-10 w-10 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-500/40 transition-all active:scale-90 shrink-0"'],

  // 6. Add button icon: bigger
  ['<svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>',
   '<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>'],

  // 7. Image column: wider (w-28 → w-36)
  ['<div className="w-28 shrink-0">',
   '<div className="w-36 shrink-0">'],

  // 8. Category image: bigger (h-10 w-10 → h-16 w-16 rounded-2xl)
  ['className="h-10 w-10 rounded-xl object-cover shrink-0"',
   'className="h-16 w-16 rounded-2xl object-cover shrink-0 shadow-sm"'],

  // 9. Category name: bigger
  ['className="text-base font-bold truncate">{cat.name}</h2>',
   'className="text-xl font-bold truncate">{cat.name}</h2>'],

  // 10. "Otros" header: bigger
  ['<h2 className="text-base font-bold">Otros</h2>',
   '<h2 className="text-xl font-bold">Otros</h2>'],

  // 11. Sin sección → Sin subcategoría
  ['>Sin sección</h3>',
   '>Sin subcategoría</h3>'],
];

let ok = 0, miss = 0;
for (const [from, to] of simple) {
  if (content.includes(from)) {
    content = content.replace(from, to);
    console.log('OK:', from.slice(0, 60));
    ok++;
  } else {
    console.log('MISS:', from.slice(0, 60));
    miss++;
  }
}

// ── Line-based replacements (template literals) ──
let lines = content.split('\n');

for (let i = 0; i < lines.length; i++) {
  const l = lines[i];

  // Description: text-xs → text-sm (inside ProductRow, has ${textSub})
  if (l.includes('text-xs leading-snug line-clamp-2') && l.includes('textSub')) {
    lines[i] = l.replace('text-xs leading-snug line-clamp-2', 'text-sm leading-snug line-clamp-2');
    console.log('OK: description size L' + (i+1));
  }

  // Delivery mode badges: bigger
  if (l.includes('rounded px-1 py-0.5 text-[10px] border')) {
    lines[i] = l.replace('rounded px-1 py-0.5 text-[10px] border', 'rounded-full px-2.5 py-1 text-xs border');
    console.log('OK: delivery badges L' + (i+1));
  }

  // Category placeholder image: h-10 w-10 → h-16 w-16, text-lg → text-2xl
  if (l.includes('h-10 w-10 rounded-xl shrink-0 flex items-center justify-center')) {
    lines[i] = l.replace(
      'h-10 w-10 rounded-xl shrink-0 flex items-center justify-center text-lg',
      'h-16 w-16 rounded-2xl shrink-0 flex items-center justify-center text-2xl'
    );
    console.log('OK: category placeholder L' + (i+1));
  }

  // Category header button padding: py-3.5 → py-4 (only in category button, not ungrouped)
  if (l.includes('px-4 py-3.5') && l.includes('justify-between') && l.includes('border-b transition-colors')) {
    lines[i] = l.replace('px-4 py-3.5', 'px-5 py-4');
    console.log('OK: category header padding L' + (i+1));
  }

  // Category header inner div gap: gap-3 → gap-4
  if (l.includes('gap-3 min-w-0') && l.includes('flex items-center')) {
    lines[i] = l.replace('gap-3 min-w-0', 'gap-4 min-w-0');
    console.log('OK: category header gap L' + (i+1));
  }

  // Section headers: smaller → bigger more visible
  if (l.includes('text-xs font-bold uppercase tracking-widest opacity-60')) {
    lines[i] = l.replace('text-xs font-bold uppercase tracking-widest opacity-60', 'text-sm font-semibold');
    console.log('OK: section header text L' + (i+1));
  }

  // Section header padding: py-2.5 → py-3
  if (l.includes('py-2.5') && l.includes('sectionHeader')) {
    lines[i] = l.replace('py-2.5', 'py-3');
    console.log('OK: section header py L' + (i+1));
  }

  // Product qty controls: h-7 w-7 → h-8 w-8
  if (l.includes('h-7 w-7 rounded-full flex items-center justify-center text-sm font-bold transition-colors')) {
    lines[i] = l.replace('h-7 w-7 rounded-full', 'h-8 w-8 rounded-full');
    console.log('OK: qty minus button L' + (i+1));
  }
  if (l.includes('h-7 w-7 rounded-full flex items-center justify-center text-sm font-bold bg-emerald-600')) {
    lines[i] = l.replace('h-7 w-7 rounded-full', 'h-8 w-8 rounded-full');
    console.log('OK: qty plus button L' + (i+1));
  }

  // Qty span: w-5 → w-6
  if (l.includes('w-5 text-center text-sm font-bold')) {
    lines[i] = l.replace('w-5 text-center text-sm font-bold', 'w-6 text-center text-base font-bold');
    console.log('OK: qty span L' + (i+1));
  }

  // Bottom price row: mt-2 → mt-3
  if (l.includes('flex items-center justify-between gap-2 mt-2')) {
    lines[i] = l.replace('gap-2 mt-2', 'gap-2 mt-3');
    console.log('OK: price row mt L' + (i+1));
  }

  // Left content padding: p-3 → p-4
  if (l.includes('flex-1 p-3 flex flex-col justify-between min-w-0')) {
    lines[i] = l.replace('flex-1 p-3 flex flex-col', 'flex-1 p-4 flex flex-col');
    console.log('OK: product card padding L' + (i+1));
  }
}

content = lines.join('\n');
fs.writeFileSync(filePath, content, 'utf8');
console.log(`\nSimple: ${ok} OK, ${miss} MISS`);
console.log('File written. Lines:', lines.length);

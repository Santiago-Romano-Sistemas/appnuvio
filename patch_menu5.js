const fs = require('fs');

// ── PublicMenuClient.tsx ──────────────────────────────────────────────────────
const menuPath = 'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/app/m/[slug]/PublicMenuClient.tsx';
let menu = fs.readFileSync(menuPath, 'utf8');
let menuLines = menu.split('\n');

const simpleMenu = [
  // 1. Ancho general: max-w-5xl → max-w-6xl (3 ocurrencias)
  // Sticky tabs wrapper + main content
  // (replace all occurrences)

  // 2. Logo: h-24 → h-36
  ['className="h-24 w-auto object-contain rounded-2xl"',
   'className="h-36 w-auto object-contain rounded-2xl"'],

  // 3. Delivery badges: px-2.5 py-1 text-xs → px-3 py-1.5 text-sm
  ['rounded-full px-2.5 py-1 text-xs border ${',
   'rounded-full px-3 py-1.5 text-sm font-medium border ${'],

  // 4. Oferta badge: más grande
  ['rounded-full px-2.5 py-1 text-xs font-bold bg-red-500 text-white shrink-0 shadow-sm',
   'rounded-full px-3 py-1.5 text-sm font-bold bg-red-500 text-white shrink-0 shadow-md'],
];

let ok = 0, miss = 0;
for (const [from, to] of simpleMenu) {
  if (menu.includes(from)) {
    menu = menu.replace(from, to);
    console.log('OK:', from.slice(0, 60));
    ok++;
  } else {
    console.log('MISS:', from.slice(0, 60));
    miss++;
  }
}

// max-w-5xl → max-w-6xl (all occurrences)
const before5xl = (menu.match(/max-w-5xl/g) || []).length;
menu = menu.replace(/max-w-5xl/g, 'max-w-6xl');
console.log(`OK: max-w-5xl → max-w-6xl x${before5xl}`);

// Line-based replacements
menuLines = menu.split('\n');
for (let i = 0; i < menuLines.length; i++) {
  const l = menuLines[i];

  // Sticky category tab buttons: bigger
  if (l.includes('shrink-0 border px-3.5 py-1.5 text-sm font-medium rounded-full')) {
    menuLines[i] = l.replace(
      'shrink-0 border px-3.5 py-1.5 text-sm font-medium rounded-full',
      'shrink-0 border px-5 py-2.5 text-base font-semibold rounded-full'
    );
    console.log('OK: sticky tab button L' + (i+1));
  }

  // Subcategory header: text-sm → text-base + left border accent
  if (l.includes('text-sm font-semibold">{section.name}</h3>')) {
    menuLines[i] = l.replace(
      'text-sm font-semibold">{section.name}</h3>',
      'text-base font-bold">{section.name}</h3>'
    );
    console.log('OK: subcategory name L' + (i+1));
  }
  if (l.includes('text-sm font-semibold">Sin subcategoría</h3>')) {
    menuLines[i] = l.replace(
      'text-sm font-semibold">Sin subcategoría</h3>',
      'text-base font-bold">Sin subcategoría</h3>'
    );
    console.log('OK: sin subcategoria name L' + (i+1));
  }

  // Subcategory header div: add left border accent + more padding
  if (l.includes('px-4 py-3 border-b') && l.includes('sectionHeader')) {
    menuLines[i] = l.replace(
      'px-4 py-3 border-b',
      'px-5 py-3.5 border-b border-l-4 border-l-emerald-500/60'
    );
    console.log('OK: subcategory header border-l L' + (i+1));
  }
  if (l.includes('px-4 py-3 border-b border-t') && l.includes('sectionHeader')) {
    menuLines[i] = l.replace(
      'px-4 py-3 border-b border-t',
      'px-5 py-3.5 border-b border-t border-l-4 border-l-emerald-500/60'
    );
    console.log('OK: sin subcategoria header border-l L' + (i+1));
  }

  // Product card min-h: min-h-36 → min-h-40
  if (l.includes('className="flex min-h-36"')) {
    menuLines[i] = l.replace('className="flex min-h-36"', 'className="flex min-h-40"');
    console.log('OK: product card min-h L' + (i+1));
  }
}

menu = menuLines.join('\n');
fs.writeFileSync(menuPath, menu, 'utf8');
console.log(`\nMenu: ${ok} simple OK, ${miss} MISS. Lines: ${menuLines.length}`);

// ── FeaturedProducts.tsx ──────────────────────────────────────────────────────
const featPath = 'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/components/FeaturedProducts.tsx';
let feat = fs.readFileSync(featPath, 'utf8');

const simpleFeat = [
  // Image bigger: h-16 w-16 → h-24 w-24
  ['className="h-16 w-16 rounded-lg object-cover shrink-0"',
   'className="h-24 w-24 rounded-xl object-cover shrink-0"'],

  // Placeholder bigger
  ['className="h-16 w-16 rounded-lg bg-linear-to-br from-indigo-500/20 to-purple-500/20 shrink-0 flex items-center justify-center text-2xl"',
   'className="h-24 w-24 rounded-xl bg-linear-to-br from-indigo-500/20 to-purple-500/20 shrink-0 flex items-center justify-center text-3xl"'],

  // Product name: font-semibold → font-bold text-base
  ['<div className="font-semibold truncate">{product.name}</div>',
   '<div className="font-bold text-base leading-snug">{product.name}</div>'],

  // Price: text-lg → text-2xl
  ['<div className="mt-1 text-lg font-bold text-indigo-400">',
   '<div className="mt-1.5 text-2xl font-bold text-indigo-400">'],

  // Grid: add lg:grid-cols-3
  ['<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">',
   '<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">'],

  // Section header bigger
  ['<h2 className="text-lg font-bold">Productos Destacados</h2>',
   '<h2 className="text-xl font-bold">Productos Destacados</h2>'],

  // Section header padding
  ['<div className="px-4 py-3 border-b border-current/20">',
   '<div className="px-5 py-4 border-b border-current/20">'],

  // Inner padding + gap
  ['<div className="p-4">',
   '<div className="p-5">'],

  // Product card padding
  ['className={`rounded-xl border p-4 ${t.productCard} hover:shadow-md transition-shadow`}',
   'className={`rounded-xl border p-5 ${t.productCard} hover:shadow-md transition-shadow`}'],

  // Gap between image and text
  ['<div className="flex items-start gap-3">',
   '<div className="flex items-start gap-4">'],
];

let fok = 0, fmiss = 0;
for (const [from, to] of simpleFeat) {
  if (feat.includes(from)) {
    feat = feat.replace(from, to);
    console.log('OK FP:', from.slice(0, 60));
    fok++;
  } else {
    console.log('MISS FP:', from.slice(0, 60));
    fmiss++;
  }
}

fs.writeFileSync(featPath, feat, 'utf8');
console.log(`\nFeaturedProducts: ${fok} OK, ${fmiss} MISS`);
console.log('\nAll done!');

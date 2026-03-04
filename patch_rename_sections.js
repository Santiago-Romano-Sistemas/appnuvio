const fs = require('fs');

function patch(filePath, replacements) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = 0;
  for (const [from, to] of replacements) {
    const count = (content.match(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
    if (count > 0) {
      content = content.replaceAll(from, to);
      console.log(`  OK x${count}: "${from.slice(0,50)}" → "${to.slice(0,50)}"`);
      changed += count;
    } else {
      console.log(`  MISS: "${from.slice(0,50)}"`);
    }
  }
  if (changed > 0) fs.writeFileSync(filePath, content, 'utf8');
  return changed;
}

// ── 1. ManageSectionsModal.tsx ───────────────────────────────────────────────
console.log('\n[ManageSectionsModal.tsx]');
patch(
  'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/components/modals/ManageSectionsModal.tsx',
  [
    ['Gestionar Secciones', 'Gestionar Subcategorías'],
    ['Nueva Sección', 'Nueva Subcategoría'],
    ['Crear Sección', 'Crear Subcategoría'],
    ['Sección creada', 'Subcategoría creada'],
    ['Sección actualizada', 'Subcategoría actualizada'],
    ['Sección eliminada', 'Subcategoría eliminada'],
    ['Secciones (', 'Subcategorías ('],
    // Keep "Creando..." as is
  ]
);

// ── 2. categories/page.tsx ───────────────────────────────────────────────────
console.log('\n[dashboard/categories/page.tsx]');
patch(
  'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/app/dashboard/categories/page.tsx',
  [
    ['🗂️ Secciones', '🗂️ Subcategorías'],
    ['Gestionar Secciones', 'Gestionar Subcategorías'],
    // Any other occurrences
    ['Nueva Sección', 'Nueva Subcategoría'],
    ['Crear Sección', 'Crear Subcategoría'],
    ['Secciones (', 'Subcategorías ('],
  ]
);

// ── 3. products/page.tsx ─────────────────────────────────────────────────────
console.log('\n[dashboard/products/page.tsx]');
patch(
  'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/app/dashboard/products/page.tsx',
  [
    ['>Sección<', '>Subcategoría<'],
    ['Sección inválida', 'Subcategoría inválida'],
    ['Nueva Sección', 'Nueva Subcategoría'],
    ['Crear Sección', 'Crear Subcategoría'],
    ['Secciones (', 'Subcategorías ('],
  ]
);

// ── 4. PublicMenuClient.tsx — botones y Custom→Personalizado ─────────────────
console.log('\n[PublicMenuClient.tsx]');
const menuPath = 'c:/Users/Tu vieja breoooo/Desktop/app/nuvio-frontend/app/m/[slug]/PublicMenuClient.tsx';
let menu = fs.readFileSync(menuPath, 'utf8');
let menuLines = menu.split('\n');

// Simple replacements
const menuSimple = [
  // Rename Custom → Personalizado
  ['🎨 Custom', '🎨 Personalizado'],
  // Make social link buttons same padding as action buttons
  ['px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors',
   'px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors'],
];

let ok = 0, miss = 0;
for (const [from, to] of menuSimple) {
  const count = (menu.match(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  if (count > 0) {
    menu = menu.replaceAll(from, to);
    console.log(`  OK x${count}: "${from.slice(0,60)}"`);
    ok++;
  } else {
    console.log(`  MISS: "${from.slice(0,60)}"`);
    miss++;
  }
}

// Line-based: theme buttons text-xs → text-sm, px-2.5 → px-4, py-1.5 → py-2
menuLines = menu.split('\n');
for (let i = 0; i < menuLines.length; i++) {
  const l = menuLines[i];

  // Theme buttons (Oscuro/Claro): text-xs → text-sm, px-2.5 py-1.5 → px-4 py-2
  if (l.includes('px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors')) {
    menuLines[i] = l.replace(
      'px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors',
      'px-4 py-2 rounded-xl border text-sm font-medium transition-colors'
    );
    console.log(`  OK: theme button L${i+1}`);
  }
}

menu = menuLines.join('\n');
fs.writeFileSync(menuPath, menu, 'utf8');
console.log(`\nMenu: ${ok} simple OK, ${miss} MISS`);
console.log('\nAll done!');

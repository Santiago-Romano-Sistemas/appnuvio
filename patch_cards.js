const fs = require("fs");

function patchByLines(file, startLine, endLine, newLines) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  // startLine/endLine are 1-based
  lines.splice(startLine - 1, endLine - startLine + 1, ...newLines.split("\n"));
  fs.writeFileSync(file, lines.join("\n"));
}

// ─── CATEGORIES page.tsx ──────────────────────────────────────────────────────
// Replace lines 607-682 (the CategoryRow return div)
patchByLines(
  "nuvio-frontend/app/dashboard/categories/page.tsx",
  607, 682,
  `    <div {...draggableProps} className={\`rounded-2xl border transition-colors \${
      editing ? "border-indigo-500/40 bg-slate-900/80" : "border-slate-800 bg-slate-950/40"
    }\`}>
      {/* Info row */}
      <div className="flex items-center gap-3 p-4">
        <span {...handleProps} className="text-slate-600 cursor-grab hover:text-slate-400 shrink-0 text-lg leading-none">≡</span>

        {imgSrc ? (
          <img
            src={imgSrc}
            alt={category.name}
            className="h-12 w-12 rounded-xl object-cover border border-slate-800 shrink-0"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900/40 shrink-0" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-100 truncate">{category.name}</span>
            <span className={\`text-xs px-2 py-0.5 rounded-full border \${badge}\`}>
              {category.isActive ? "Activa" : "Inactiva"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 flex flex-wrap gap-3">
            <span>Orden: <span className="text-slate-400">{category.sortOrder ?? 1}</span></span>
            <span>ID: <span className="text-slate-400">{category.id}</span></span>
            {productCount > 0 && <span className="text-amber-400 font-medium">{productCount} productos</span>}
          </div>
        </div>
      </div>

      {/* Actions row */}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-4 border-t border-slate-800/40 pt-3">
        <button
          onClick={() => editing ? onCancelEdit() : onStartEdit(category)}
          className={\`h-9 px-4 rounded-xl border text-sm font-medium transition-all \${
            editing
              ? "border-indigo-700 bg-indigo-900/40 text-indigo-300 hover:bg-indigo-900/60"
              : "border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:border-slate-600"
          }\`}
        >
          {editing ? "✕ Cancelar" : "✏️ Editar"}
        </button>

        {!editing && (
          <button
            onClick={() => onOpenSections(category)}
            className="h-9 px-4 rounded-xl border border-blue-800/60 bg-blue-950/30 text-sm text-blue-300 hover:bg-blue-950/60 transition-all"
          >
            🗂️ Subcategorías
          </button>
        )}

        {!editing && (
          <button
            onClick={() => onToggle(category)}
            className={\`h-9 px-4 rounded-xl border text-sm transition-all \${
              category.isActive
                ? "border-amber-800/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60"
                : "border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"
            }\`}
          >
            {category.isActive ? "⏸ Desactivar" : "▶ Activar"}
          </button>
        )}

        {!editing && (
          <button
            onClick={() => onDelete(category)}
            className="h-9 px-4 rounded-xl border border-red-800/60 bg-red-950/30 text-sm text-red-300 hover:bg-red-950/60 transition-all ml-auto"
          >
            🗑️ Eliminar
          </button>
        )}
      </div>
    </div>
  );
}`
);
console.log("✅ categories/page.tsx patched");

// ─── PRODUCTS page.tsx ────────────────────────────────────────────────────────
// We need exact line numbers. Let's find them dynamically.
{
  const file = "nuvio-frontend/app/dashboard/products/page.tsx";
  const lines = fs.readFileSync(file, "utf8").split("\n");

  // Find start of ProductRow return div
  let wrapperStart = -1;
  let innerDivStart = -1;
  let actionsStart = -1;
  let actionsEnd = -1;
  let funcEnd = -1;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    // 1-based line index = i+1

    if (wrapperStart === -1 && ln.includes("draggableProps") && ln.includes("rounded-xl border p-3")) {
      wrapperStart = i + 1;
    }
    if (wrapperStart !== -1 && innerDivStart === -1 && ln.includes('flex flex-col gap-2 md:flex-row')) {
      innerDivStart = i + 1;
    }
    if (wrapperStart !== -1 && actionsStart === -1 && ln.includes('flex flex-wrap gap-2') && i > wrapperStart + 10) {
      actionsStart = i + 1;
    }
    if (actionsStart !== -1 && actionsEnd === -1 && ln.trim() === '</div>' && i > actionsStart + 5) {
      actionsEnd = i + 1;
    }
    if (actionsEnd !== -1 && funcEnd === -1 && ln.trim() === '}' && lines[i-1] && lines[i-1].trim() === '}') {
      funcEnd = i + 1;
      break;
    }
  }

  console.log(`  wrapperStart=${wrapperStart}, innerDivStart=${innerDivStart}, actionsStart=${actionsStart}, actionsEnd=${actionsEnd}, funcEnd=${funcEnd}`);

  // We'll replace: from wrapperStart to the closing } of the function
  // Find the actual end of the ProductRow function (line with just `}` after `  );`)
  let rowFuncEnd = -1;
  for (let i = 1100; i < lines.length; i++) {
    if (lines[i].trim() === ');' && lines[i+1] && lines[i+1].trim() === '}') {
      rowFuncEnd = i + 2; // the closing }
      break;
    }
  }
  console.log(`  rowFuncEnd=${rowFuncEnd}`);

  // Replace from wrapperStart to rowFuncEnd
  if (wrapperStart < 1050 || wrapperStart > 1080) {
    console.error(`❌ wrapperStart out of expected range: ${wrapperStart}`);
    process.exit(1);
  }

  const newProductRowReturn = `    <div {...draggableProps} className={\`rounded-2xl border p-4 transition-colors \${
      editing ? "border-indigo-500/40 bg-slate-900/80" : "border-slate-800 bg-slate-950/40"
    }\`}>
      <div className="flex items-start gap-3">
        <span {...handleProps} className="mt-1 text-slate-600 cursor-grab hover:text-slate-400 shrink-0 text-lg leading-none">≡</span>

          {imgSrc ? (
            <img
              src={imgSrc}
              alt={p.name}
              className="h-12 w-12 rounded-xl object-cover border border-slate-800 shrink-0"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900/40 shrink-0" />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-slate-100 truncate">{p.name}</span>
              <span className={\`text-xs px-2 py-0.5 rounded-full border \${badge}\`}>{p.status}</span>
            </div>

            <div className="mt-1 text-xs text-slate-500 flex flex-wrap gap-3">
              <span>
                Precio:{" "}
                <span className="font-mono text-slate-400">{p.price == null ? "-" : \`$\${p.price}\`}</span>
              </span>
              {(p as any).cost != null && (
                <span>
                  Costo:{" "}
                  <span className="font-mono text-slate-400">\${(p as any).cost}</span>
                </span>
              )}
              {p.price != null && (p as any).cost != null && (p as any).cost > 0 && (
                <span>
                  Ganancia:{" "}
                  <span className={\`font-mono font-semibold \${Number(p.price) - Number((p as any).cost) >= 0 ? "text-emerald-400" : "text-red-400"}\`}>
                    \${(Number(p.price) - Number((p as any).cost)).toFixed(2)}{" "}
                    ({(((Number(p.price) - Number((p as any).cost)) / Number((p as any).cost)) * 100).toFixed(1)}%)
                  </span>
                </span>
              )}
              <span>Cat: <span className="font-mono text-slate-400">{categoryLabel}</span></span>
              <span>ID: <span className="font-mono text-slate-400">{p.id}</span></span>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-800/40">
              <button
                onClick={() => editing ? onCancelEdit() : onStartEdit(p)}
                className={\`h-9 px-4 rounded-xl border text-sm font-medium transition-all \${
                  editing
                    ? "border-indigo-700 bg-indigo-900/40 text-indigo-300 hover:bg-indigo-900/60"
                    : "border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:border-slate-600"
                }\`}
              >
                {editing ? "✕ Cancelar" : "✏️ Editar"}
              </button>
              {!editing && (
                <>
                  <button
                    onClick={() => onToggle(p)}
                    className={\`h-9 px-4 rounded-xl border text-sm transition-all \${
                      p.status === "ACTIVE"
                        ? "border-amber-800/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60"
                        : "border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"
                    }\`}
                  >
                    {p.status === "ACTIVE" ? "⏸ Desactivar" : "▶ Activar"}
                  </button>
                  <button
                    onClick={() => onDelete(p)}
                    className="h-9 px-4 rounded-xl border border-red-800/60 bg-red-950/30 text-sm text-red-300 hover:bg-red-950/60 transition-all ml-auto"
                  >
                    🗑️ Eliminar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
    </div>
  );
}`;

  lines.splice(wrapperStart - 1, rowFuncEnd - wrapperStart + 1, ...newProductRowReturn.split("\n"));
  fs.writeFileSync(file, lines.join("\n"));
  console.log("✅ products/page.tsx patched");
}

console.log("\n🎉 Done!");

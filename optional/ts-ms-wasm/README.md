# Optional: Microsoft TypeScript 7 (WebAssembly) as a runtime TypeScript pack

Generates `src_packs/ts/<version>-ms-wasm/TypeScript.packed.js`: a drop-in `global.transpiler.typescript` backed by Microsoft's own TypeScript 7 compiler (Go, built for wasip1 as `@typescript/typescript-wasip1-wasm`), driven in-process through the official `typescript/sync` API and its `WasmTransport`. No rebuild of Node.JS+ is needed:
```
node -r <path>/src_packs/ts/7.1.2-ms-wasm/TypeScript.packed.js app.ds
```

## Trade-offs
- Output matches the tsrs pack (`src_packs/ts/7.1.0`) on every file tested; both follow TypeScript 7 semantics (no `target: ES5`).
- Experimental: Microsoft marks the wasm entry point "may change without notice".
- Heavy: the pack is about 13 MB, and the first transpile costs about 1 s and +250 MB RAM (the instance then stays loaded). Calls are slower than with the tsrs pack. Prefer tsrs unless you specifically want Microsoft's build.
- String options (`module: "commonjs"`, `target: "es2020"`, `jsx: "react-jsx"`...) are mapped to the numbers the compiler needs, like TypeScript 6's `transpileModule`.
- Syntax errors are warned on stderr (code is still emitted); `TSRS_QUIET=1` silences them; `reportDiagnostics: true` returns them instead.

## Regenerate for a new TypeScript release
In an empty folder, with a Node.js whose folder is on `PATH` (esbuild's install script runs `node`):
1. `npm i typescript@<ver> @typescript/typescript-wasip1-wasm@<ver> esbuild`
2. Copy `entry.template.mjs` to `entry.mjs`, replacing `__NODE_MODULES__` with the absolute path of that `node_modules` folder (forward slashes). The package's `exports` map hides the files needed, so they are imported by path.
3. `node node_modules/esbuild/bin/esbuild entry.mjs --bundle --platform=node --format=cjs --target=node22 --minify --legal-comments=inline --outfile=bundle.cjs`
4. `node make-ms-pack.cjs bundle.cjs node_modules/@typescript/typescript-wasip1-wasm/lib/tsc.wasm <tree>/src_packs/ts/<ver>-ms-wasm/TypeScript.packed.js <ver>` (brotli compression of the 51 MB wasm takes about 2 minutes).
5. Copy `node_modules/@typescript/typescript-wasip1-wasm/LICENSE` and `NOTICE.txt` next to it, as `LICENSE.txt` and `NOTICE.txt`.

## Files
- `entry.template.mjs`: bundle entry (sync API client, WASM transport, option enums).
- `make-ms-pack.cjs`: wraps the bundle and the brotli+base64 wasm into the pack.

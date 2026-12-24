# Optional: Node.JS+ with tsrs as the TypeScript engine

This folder builds the optional "tsrs edition" of Node.JS+ (`node-tsrs.exe`): `#ts` blocks and `.ts` files are transpiled by [tsrs](https://github.com/oxc-project/tsrs) 7.1.0 (a Rust port of the TypeScript 7 compiler, built as WebAssembly) instead of the bundled TypeScript 6.0.3. Unofficial, unaffiliated with Microsoft or the oxc project. The plain `node.exe` is not affected.

The tsrs edition differs from plain Node.JS+ in exactly one file, `lib/internal/modules/cjs/loader.js`, which gets a generated block (between `// TSRS-BEGIN` and `// TSRS-END`) holding the wasm.

## Build it
From the tree root, in a Visual Studio x64 developer prompt, after a normal build of Node.JS+:
```
optional\tsrs\build-tsrs.cmd
```
It splices tsrs into `loader.js`, rebuilds `node` incrementally, saves the result as `out\Release\node-tsrs.exe`, restores the original `loader.js` and rebuilds again so `out\Release\node.exe` is plain once more. `NOREBUILD=1` skips that second build. `TSRS_AFFINITY=<hex mask>` pins both builds to some CPUs (they always run at below-normal priority).

## Runtime switch
- Default: tsrs.
- `TS_ENGINE=ts6`: the bundled TypeScript 6.0.3 (still included, as `transpiler.typescript6`).
- Checked on every call, so it can also be changed at runtime via `process.env.TS_ENGINE`.
- Only `transpileModule()`/`transpile()` switch engines; every other `transpiler.typescript` property is TypeScript 6's.
- First use costs about 70 ms (wasm decode and compile), then about 3 ms per call (TypeScript 6: about 1 ms).
- Compiler options work as with TypeScript 6: string values (`module: "commonjs"`, `target: "es2020"`, `jsx: "react-jsx"`) are mapped to the numbers tsrs needs, numeric values pass through. TypeScript 7 has no ES3/ES5 output, so `target: "es5"` gives ES2015.

## Without rebuilding Node.JS+
`src_packs/ts/7.1.0/TypeScript.packed.js` is the same engine as a runtime drop-in for the plain `node.exe`: `node -r <path>/TypeScript.packed.js app.ds`.

## Rebuild the wasm from source (optional)
1. Download the tsrs v7.1.0 sources (tag `v7.1.0`, commit `a65767fabed748f84e7293abfa4c853a02f560be`) and apply `tsrs-transpile-v7.1.0.patch` with `git apply`.
2. `rustup toolchain install 1.100.1 -t wasm32-wasip1`
3. Run `build.cmd` from the tsrs source folder. Output: `target/wasm32-wasip1/release/tsrs_wasm.wasm`.
4. `npm i binaryen`, then `node wasm-opt.cjs target/wasm32-wasip1/release/tsrs_wasm.wasm tsrs_transpile.wasm`.
5. Optional: `node make-pack.cjs tsrs_transpile.wasm TypeScript.packed.js` regenerates the runtime drop-in.

## Files
- `build-tsrs.cmd`: builds `out\Release\node-tsrs.exe` (see above).
- `make-splice.cjs`: splices the wasm into a `loader.js` (`node make-splice.cjs <loader.js> <wasm>`; idempotent).
- `tsrs_transpile.wasm`: tsrs 7.1.0 with the transpile export, optimized with `wasm-opt`.
- `tsrs-transpile-v7.1.0.patch`: the change to tsrs (adds a `tsrs_transpile` export to the `tsrs_wasm` crate, drops the embedded `lib.*.d.ts`).
- `build.cmd`, `wasm-opt.cjs`, `make-pack.cjs`: wasm build, optimizer and runtime-pack scripts.
- `LICENSE.tsrs`, `NOTICE.tsrs`: tsrs licence (Apache-2.0) and notices.

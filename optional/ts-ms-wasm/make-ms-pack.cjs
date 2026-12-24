// Generates src_packs/ts/<ver>-ms-wasm/TypeScript.packed.js: global.transpiler.typescript backed by Microsoft's own
// TypeScript 7 compiler (Go, built for wasip1: @typescript/typescript-wasip1-wasm) driven in-process through the official
// typescript/sync API + WasmTransport, bundled to CJS with esbuild.
//   node make-ms-pack.cjs <bundle.cjs> <tsc.wasm> <out TypeScript.packed.js> <version>
// Same convention as the other packs: `node -r ./TypeScript.packed.js app.ds`. Lazy: nothing is decoded until the first call.
const fs = require('fs'), zlib = require('zlib');
const [bundlePath, wasmPath, out, ver] = process.argv.slice(2);
if (!ver) { console.error('usage: node make-ms-pack.cjs <bundle.cjs> <tsc.wasm> <out> <version>'); process.exit(2); }
const bundle = fs.readFileSync(bundlePath, 'utf8');
const br = zlib.brotliCompressSync(fs.readFileSync(wasmPath), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } });
const code = `// Microsoft TypeScript ${ver} (TypeScript 7, Go) as WebAssembly (wasip1), driven in-process via the official typescript/sync
// API with its WasmTransport. Apache-2.0, Copyright (c) Microsoft Corporation: LICENSE.txt / NOTICE.txt next to this file.
// Generated for Node.JS+ by make-ms-pack.cjs. EXPERIMENTAL (Microsoft marks the wasm entry point "may change without notice").
// First use: about 1 s and +250 MB RAM (decode + compile + instantiate the 51 MB module); the instance then stays loaded.
global.transpiler ??= {};
global.transpiler.typescript=(function(){
  const VERSION='${ver}';
  const WASM_B64='${br.toString('base64')}';
  let M=null,api=null;
  function lib(){
    if(M)return M;
    const module={exports:{}};
    (function(module,exports,require){
${bundle}
    })(module,module.exports,require);
    return M=module.exports;
  }
  function getApi(){
    if(api)return api;
    const m=lib();
    const wasm=new WebAssembly.Module(require('zlib').brotliDecompressSync(Buffer.from(WASM_B64,'base64')));
    const instance=m.instantiateWasmSync(wasm,{stdout(){},stderr(){}});
    api=new m.API({transport:new m.WasmTransport({instance})});
    return api;
  }
  // TS6's transpileModule accepts tsconfig-style strings ("commonjs", "esnext", "react-jsx"); the Go side needs the numbers.
  const SPECIAL={moduleResolution:{node:'Node10',classic:'Classic'},newLine:{crlf:'CarriageReturnLineFeed',lf:'LineFeed'}};
  function enumOf(key){const m=lib();return {target:m.ScriptTarget,module:m.ModuleKind,jsx:m.JsxEmit,moduleResolution:m.ModuleResolutionKind,newLine:m.NewLineKind,moduleDetection:m.ModuleDetectionKind}[key];}
  function fixOptions(co){
    if(!co)return {};
    const r={};
    for(const k of Object.keys(co)){
      let v=co[k];
      const e=typeof v==='string'&&enumOf(k);
      if(e){
        const s=v.toLowerCase(),sp=SPECIAL[k]&&SPECIAL[k][s];
        const name=sp||Object.keys(e).find((n)=>isNaN(+n)&&n.toLowerCase()===s.replace(/-/g,''));
        if(name===undefined)throw new TypeError('TypeScript '+VERSION+': unsupported '+k+' "'+v+'"');
        v=e[name];
      }
      r[k]=v;
    }
    return r;
  }
  function toTs6Diag(d){
    const p=d.startPosition||{line:0,character:0};
    return {messageText:d.text,category:d.category,code:d.code,start:d.pos,length:(d.end||d.pos)-d.pos,line:p.line,character:p.character,
      toString(){return (p.line+1)+':'+(p.character+1)+' TS'+d.code+': '+d.text;}};
  }
  function run(src,opts){
    opts=opts||{};
    const r=getApi().transpileModule(src,{compilerOptions:fixOptions(opts.compilerOptions),fileName:opts.fileName,reportDiagnostics:true});
    const diags=(r.diagnostics||[]).map(toTs6Diag);
    const errs=diags.filter((d)=>d.category===1);
    if(errs.length&&!opts.reportDiagnostics&&!global.process.env.TSRS_QUIET)
      console.error('[ts '+VERSION+'] '+(opts.fileName||'#ts block')+': '+errs.length+' syntax error(s) (line:col relative to the code compiled):'+String.fromCharCode(10)+errs.map(String).join(String.fromCharCode(10)));
    const res={outputText:r.outputText,diagnostics:opts.reportDiagnostics?diags:[]};
    if(r.sourceMapText)res.sourceMapText=r.sourceMapText;
    return res;
  }
  return {
    version:VERSION,
    transpileModule(src,opts){return run(src,opts);},
    transpile(src,compilerOptions,fileName){return run(src,{compilerOptions,fileName}).outputText;},
  };
}());
`;
fs.writeFileSync(out, code);
console.log('wrote', out, 'bytes', code.length, '(wasm brotli', br.length + ')');

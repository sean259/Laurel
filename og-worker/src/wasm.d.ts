// Wrangler bundles .wasm imports as compiled WebAssembly modules (Workers can't compile them at runtime).
declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}

// Font files are bundled as raw bytes (the "Data" rule in wrangler.jsonc).
declare module "*.ttf" {
  const data: ArrayBuffer;
  export default data;
}

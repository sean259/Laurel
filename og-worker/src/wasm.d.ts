// Wrangler bundles .wasm imports as compiled WebAssembly modules (Workers can't compile them at runtime).
declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}

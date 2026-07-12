// Empty stub that replaces @icr/polyseg-wasm at build time.
//
// @cornerstonejs/tools imports @icr/polyseg-wasm for SURFACE segmentation
// conversion, which this app does not use (we only view NIfTI volumes and
// labelmaps). The real package is an emscripten .wasm module that does not
// bundle cleanly under Next's webpack, so we swap it for this no-op via a
// NormalModuleReplacementPlugin in next.config.mjs. If surface segmentation is
// ever needed, remove the replacement and add proper WASM asset handling.
module.exports = {};

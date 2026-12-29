// One place to build a GLTFLoader that can read compressed models (Draco, meshopt, KTX2).
// Decoders are served from /draco and /basis (copied from three/examples/jsm/libs).
// Models that are not compressed load exactly as before, so this is safe to use everywhere.
import type { WebGLRenderer } from "three";

export async function makeGLTFLoader(renderer?: WebGLRenderer) {
  const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }, { KTX2Loader }] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/loaders/DRACOLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    import("three/examples/jsm/loaders/KTX2Loader.js"),
  ]);
  const loader = new GLTFLoader();
  const draco = new DRACOLoader().setDecoderPath("/draco/");
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  if (renderer) loader.setKTX2Loader(new KTX2Loader().setTranscoderPath("/basis/").detectSupport(renderer));
  return loader;
}

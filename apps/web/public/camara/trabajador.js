// Finds the body in each picture, away from the page so the game never stutters. A classic worker:
// MediaPipe loads its engine with importScripts, which module workers do not have.
const CARPETA = '/assets/camara/1/';
let detector = null;
let cuantas = 1;

/** The engine is served compressed: three megabytes instead of nine. */
async function motor() {
  const r = await fetch(`${CARPETA}vision_wasm_internal.wasm.bin`);
  if (!r.ok) throw new Error(`wasm ${r.status}`);
  const abierto = r.body.pipeThrough(new DecompressionStream('gzip'));
  const tipo = { headers: { 'Content-Type': 'application/wasm' } };
  return URL.createObjectURL(await new Response(abierto, tipo).blob());
}
async function preparar() {
  const [{ PoseLandmarker }, wasmBinaryPath] = await Promise.all([
    import(`${CARPETA}vision_bundle.mjs`),
    motor(),
  ]);
  const archivos = { wasmLoaderPath: `${CARPETA}vision_wasm_internal.js`, wasmBinaryPath };
  detector = await PoseLandmarker.createFromOptions(archivos, {
    // The processor and not the graphics card: it gives the same points on every device.
    baseOptions: { modelAssetPath: `${CARPETA}pose_landmarker_lite.task`, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
  URL.revokeObjectURL(wasmBinaryPath);
}
const listo = preparar().then(
  () => postMessage({ listo: true }),
  (e) => postMessage({ error: String(e?.message ?? e) }),
);

addEventListener('message', ({ data }) => void buscar(data));
async function buscar({ foto, t, personas }) {
  await listo;
  let puntos = [];
  try {
    if (personas !== cuantas) {
      cuantas = personas;
      await detector.setOptions({ numPoses: personas });
    }
    puntos = detector.detectForVideo(foto, t).landmarks;
  } catch {
    // One bad picture: the next one will do.
  }
  foto.close();
  postMessage({ t, puntos });
}

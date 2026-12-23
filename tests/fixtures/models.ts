import { RIPCURRENT_MODEL } from '../../src/seasons/rebuilt2026/robots/ripcurrent4414';
import ripcurrent from '../../src/seasons/rebuilt2026/robots/ripcurrent4414.glb?inline';

/** Load 4414's .glb (in the browser its season does it before the robots are built). */
export async function loadModels() {
  await RIPCURRENT_MODEL.parse(await (await fetch(ripcurrent)).arrayBuffer());
}

import { OVERLOAD_MODEL } from '../../src/seasons/rebuilt2026/robots/overload254';
import overload from '../../src/seasons/rebuilt2026/robots/overload254.glb?inline';
import { RIPCURRENT_MODEL } from '../../src/seasons/rebuilt2026/robots/ripcurrent4414';
import ripcurrent from '../../src/seasons/rebuilt2026/robots/ripcurrent4414.glb?inline';

/** Load the owner's .glb robots (in the browser their season does it before the robots are built). */
export async function loadModels() {
  await RIPCURRENT_MODEL.parse(await (await fetch(ripcurrent)).arrayBuffer());
  await OVERLOAD_MODEL.parse(await (await fetch(overload)).arrayBuffer());
}

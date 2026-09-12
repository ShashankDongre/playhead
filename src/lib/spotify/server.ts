import "server-only";
import { LocalPilot } from "./pilot";
// One process only. Shared across route bundles/HMR; never a browser module.
const processState = globalThis as typeof globalThis & {
  playheadLocalPilot?: LocalPilot;
};
export const pilot = (processState.playheadLocalPilot ??= new LocalPilot());

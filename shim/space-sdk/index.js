// Standalone shim so the Lofty POS server actions run outside Muse
// on the owner's own free Render service. Same shape the actions
// were written against: defineAction({request, response, handler})
// and zod as `z`.
import { z } from "zod";

export { z };

export function defineAction(config) {
  return config;
}

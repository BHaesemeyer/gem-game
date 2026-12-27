// Serves the built game from dist/, plus:
//   POST /api/track  counts how runs go (see worker/stats.js)
//   GET  /stats      private dashboard (see worker/stats.js)
import {handleStats, handleTrack} from './stats.js';

export default {
  async fetch(request, env, ctx) {
    const {pathname} = new URL(request.url);
    if (pathname === '/api/track') return handleTrack(request, env, ctx);
    if (pathname === '/stats') return handleStats(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
};

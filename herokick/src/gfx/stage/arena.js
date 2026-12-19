// src/gfx/stage/arena.js — 경기장 하나를 조립한다: 바닥 · 선 · 하늘 · 바다 · 골대 · 소품 · 관중 · 전광판 · 날씨 · 해저드. 담당 gfx-stage.
// 경기장마다 한 번 지어 Stage 가 캐시에 둔다(회전목마가 같은 경기장을 여러 번 다시 불러도 다시 짓지 않는다).

import * as THREE from '../three.js';
import { disposeObject } from '../gltf.js';
import { buildPitch } from './pitch.js';
import { buildSky, buildSea } from './sky.js';
import { buildGoals } from './goals.js';
import { buildProps, layoutFor, thinEntries, entryMatrix } from './props.js';
import { buildCrowd } from './crowd.js';
import { createCrowdMood } from './crowdmood.js';
import { buildCrowdFx } from './crowdfx.js';
import { buildScoreboard } from './scoreboard.js';
import { buildWeather } from './weather.js';
import { buildHazards } from './hazards.js';

/**
 * buildArena({ pitch, catalog, layouts, quality, night }) → Promise<Arena>
 * Arena = { id, key, pitch, night, root, stats, sync(match), onEvent(ev), update(dt, worldDt, camera, center),
 *           setTeams(c0, c1, match), crowdMood, crowd, crowdFx, gust, hazards, weather, dispose() }
 */
export async function buildArena({ pitch, catalog, layouts, quality, night = false }) {
  const root = new THREE.Group();
  root.name = 'arena:' + pitch.id;
  const layout = layoutFor(pitch, layouts, catalog);
  const entries = thinEntries(layout.entries, quality.propDensity ?? 1);

  const [ground, goals, props, hazards] = await Promise.all([
    buildPitch(pitch, quality),
    buildGoals(entries.filter((e) => e.prop === 'goal'), quality),
    buildProps({ pitch, entries, catalog, quality, night, skip: new Set(['goal']) }),
    buildHazards(pitch, catalog),
  ]);
  const sky = buildSky(pitch.look, night);
  const sea = pitch.look.props && pitch.look.props.includes('sea_plane') ? buildSea(pitch.look) : null;
  const mood = createCrowdMood(pitch.id.length * 977 + pitch.id.charCodeAt(0));
  const crowd = pitch.look.crowd && props.anchors.stand.length
    ? await buildCrowd({ stands: props.anchors.stand, meta: props.anchors.standMeta, density: quality.crowdDensity ?? 1, pitchId: pitch.id, look: pitch.look,
      walls: entries.filter((e) => e.prop === 'dirt_wall').map((e) => entryMatrix(e)), mood })
    : null;
  const cfx = buildCrowdFx({ crowd, quality, pitch, mood });
  const board = buildScoreboard(props.anchors.scoreboard);
  const weather = buildWeather(pitch.look, quality);
  // stadium show (STADIUM_SPEC 5): theme life, light/sky cues, beams, pitch pools — behind one literal dynamic import (R11)
  let show = null;
  try { show = (await import('./ambient.js')).buildAmbient({ pitch, quality, night, sky, sea, ground, props, weather, hazards }); } catch (e) { show = null; }

  root.add(sky.mesh, ground.group, goals.group, props.group, hazards.group, board.group);
  if (sea) root.add(sea.group);
  if (crowd) root.add(crowd.group);
  root.add(cfx.group);
  if (weather.points) root.add(weather.points);
  if (show) root.add(show.group);

  const stats = {
    source: layout.source,
    placed: props.stats.placed,
    fallback: props.stats.fallback,
    fallbackIds: props.stats.fallbackIds.slice(),
    goalsFallback: goals.goals.filter((g) => g.fallback).length,
    crowd: crowd ? crowd.count : 0,
    fans: crowd ? crowd.stats.fans : 0,
    cards: crowd ? crowd.stats.cards : 0,
    flashPts: cfx.stats.flashPts,
    show: show ? show.info() : null,
  };

  let time = 0;
  return {
    id: pitch.id,
    key: pitch.id + (night ? ':night' : ''),
    pitch, night, root, stats, hazards, weather, goals, crowd, crowdMood: mood, crowdFx: cfx,
    get gust() { return hazards.gust; },
    sync(match) {
      board.sync(match);
      hazards.sync(match, time);
      if (show) show.sync(match);
    },
    show,
    /** the stage light rig, so the show can cue dims / strobes / gold (stage.js calls this on activate) */
    bindRig(rig) { if (show) { show.bindRig(rig); show.mood = mood; } },
    onEvent(ev, match) {
      mood.onEvent(ev, match);
      cfx.onEvent(ev, match);
      if (show) show.onEvent(ev, match);
      switch (ev.type) {
        case 'net': goals.onNet(ev); break;
        case 'goal': goals.onGoal(ev); break;
        case 'ballPost': goals.onPost(ev); break;
        case 'hazard': hazards.onEvent(ev); break;
        default: break;
      }
    },
    update(dt, worldDt, camera, center, match = null) {
      const crowdDt = match && match.cine && match.cine.kind === 'timestop' ? 0 : dt;   // crowd clock (R2): frozen in time-stop
      mood.update(crowdDt, match);
      if (crowd) crowd.update(crowdDt, dt, match);
      cfx.update(dt, worldDt);
      time += dt;
      sky.update(camera, time);
      if (sea) sea.update(time);
      goals.update(worldDt);
      hazards.update(dt);
      weather.update(worldDt, center, hazards.gust.k > 0.01 ? hazards.gust : null);
      if (show) show.update(dt, worldDt, camera, center);
    },
    /** c0/c1 kept for the old signature; the crowd reads full colours, dir and ids from match (null = backdrop) */
    setTeams(c0, c1, match = null) { if (crowd) crowd.setTeams(match); cfx.setTeams(match); mood.reset(match); if (show) show.setTeams(c0, c1); },
    reset() { goals.reset(); cfx.clear(); mood.reset(null); if (show) show.reset(); },
    setViewport(h, fov) { weather.setViewport(h, fov); if (show) show.setViewport(h, fov); },
    dispose() { disposeObject(root); },
  };
}

// src/gfx/stage/arena.js — 경기장 하나를 조립한다: 바닥 · 선 · 하늘 · 바다 · 골대 · 소품 · 관중 · 전광판 · 날씨 · 해저드. 담당 gfx-stage.
// 경기장마다 한 번 지어 Stage 가 캐시에 둔다(회전목마가 같은 경기장을 여러 번 다시 불러도 다시 짓지 않는다).

import * as THREE from '../three.js';
import { disposeObject } from '../gltf.js';
import { buildPitch } from './pitch.js';
import { buildSky, buildSea } from './sky.js';
import { buildGoals } from './goals.js';
import { buildProps, layoutFor, thinEntries } from './props.js';
import { buildCrowd } from './crowd.js';
import { buildScoreboard } from './scoreboard.js';
import { buildWeather } from './weather.js';
import { buildHazards } from './hazards.js';

/**
 * buildArena({ pitch, catalog, layouts, quality, night }) → Promise<Arena>
 * Arena = { id, key, pitch, night, root, stats, sync(match), onEvent(ev), update(dt, worldDt, camera, center),
 *           setTeams(c0, c1), cheer(k), gust, hazards, weather, dispose() }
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
  const crowd = pitch.look.crowd && props.anchors.stand.length
    ? await buildCrowd({ stands: props.anchors.stand, meta: props.anchors.standMeta, density: quality.crowdDensity ?? 1, cast: quality.shadowCasters === 'all' })
    : null;
  const board = buildScoreboard(props.anchors.scoreboard);
  const weather = buildWeather(pitch.look, quality);

  root.add(sky.mesh, ground.group, goals.group, props.group, hazards.group, board.group);
  if (sea) root.add(sea.group);
  if (crowd) root.add(crowd.group);
  if (weather.points) root.add(weather.points);

  const stats = {
    source: layout.source,
    placed: props.stats.placed,
    fallback: props.stats.fallback,
    fallbackIds: props.stats.fallbackIds.slice(),
    goalsFallback: goals.goals.filter((g) => g.fallback).length,
    crowd: crowd ? crowd.count : 0,
  };

  let time = 0;
  return {
    id: pitch.id,
    key: pitch.id + (night ? ':night' : ''),
    pitch, night, root, stats, hazards, weather, goals,
    get gust() { return hazards.gust; },
    sync(match) {
      board.sync(match);
      hazards.sync(match, time);
    },
    onEvent(ev) {
      switch (ev.type) {
        case 'net': goals.onNet(ev); break;
        case 'goal': goals.onGoal(ev); if (crowd) crowd.cheer(1); break;
        case 'ballPost': goals.onPost(ev); break;
        case 'hazard': hazards.onEvent(ev); break;
        case 'golden': if (crowd) crowd.cheer(0.6); break;
        case 'phase': if (crowd && (ev.phase === 'intro' || ev.phase === 'fulltime')) crowd.cheer(0.7); break;
        default: break;
      }
    },
    update(dt, worldDt, camera, center) {
      time += dt;
      sky.update(camera, time);
      if (sea) sea.update(time);
      goals.update(worldDt);
      hazards.update(dt);
      if (crowd) crowd.update(dt);
      weather.update(worldDt, center, hazards.gust.k > 0.01 ? hazards.gust : null);
    },
    setTeams(c0, c1) { if (crowd) crowd.setTeams(c0, c1); },
    cheer(k) { if (crowd) crowd.cheer(k); },
    reset() { goals.reset(); },
    setViewport(h, fov) { weather.setViewport(h, fov); },
    dispose() { disposeObject(root); },
  };
}

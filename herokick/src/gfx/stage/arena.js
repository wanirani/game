// src/gfx/stage/arena.js — 경기장 하나를 조립한다: 바닥 · 선 · 하늘 · 바다 · 골대 · 소품 · 관중 · 전광판 · 날씨 · 해저드. 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 경기장마다 한 번 지어 Stage 가 캐시에 둔다(회전목마가 같은 경기장을 여러 번 다시 불러도 다시 짓지 않는다).

import * as THREE from '../three.js';
import { disposeObject } from '../gltf.js';
import { unseenWhen } from '../unseen.js';
import { buildPitch } from './pitch.js';
import { buildSky, buildSea } from './sky.js';
import { buildGoals } from './goals.js';
import { buildProps, layoutFor, thinEntries } from './props.js';
import { buildScoreboard } from './scoreboard.js';
import { buildWeather } from './weather.js';
import { buildHazards } from './hazards.js';
import { teamPalette } from './teamcolors.js';
import { BALANCE } from '../../data/index.js';
import { again } from '../../core/retry.js';
import { breathe } from '../../core/slice.js';

const PARTY_AT = (BALANCE.match && BALANCE.match.goal && BALANCE.match.goal.netCamTicks) || 0;   // 골의 축포가 시작되는 골 단계의 틱

/** 하늘 → 경기장의 열쇠의 끝 (stage.js 도 이것으로 찾는다): false 낮 | 'dusk' 노을 | 'lit' 조명을 켠 저녁 | true 밤 */
export const nightKey = (night) => (night === 'lit' ? ':lit' : night === 'dusk' ? ':dusk' : night ? ':night' : '');

/**
 * buildArena({ pitch, catalog, layouts, quality, night, assets, text, mood, venue, ground }) → Promise<Arena>
 * Arena = { id, key, pitch, night, root, stats, sync(match), onEvent(ev), update(dt, worldDt, camera, center),
 *           setTeams(c0, c1, match, keepMood), reset(keepMood), crowdMood, crowd, crowdFx, gust, hazards, weather, dispose() }
 * ground: stands of its own for a career league that plays on a hero pitch: { key, plan, share } (venue.js groundPlan).
 * mood: an existing crowd mood to keep (Stage passes the live one when a quality change rebuilds the arena mid-match).
 * The crowd (crowd.js 28 KB + crowdmood.js) loads with literal dynamic imports like the show (R11, RV-10): not title-path bytes.
 */
export async function buildArena({ pitch, catalog, layouts, quality, night = false, assets = null, text = null, mood: moodIn = null, venue = null, ground: own = null, calm = () => false }) {
  // 도전 모드의 구장 (CAREER_SPEC 11장): 색 · 배치 · 소품 목록 · 관중을 바꾼다. 영웅 경기는 venue 가 null 이라 받지도 않는다 (R11)
  const dress = venue ? await (await again(() => import('./venue.js'))).applyVenue({ venue, pitch, catalog, quality, assets }) : null;
  if (dress) { pitch = dress.pitch; catalog = dress.catalog; }
  const root = new THREE.Group();
  root.name = 'arena:' + pitch.id;
  const layout = dress ? { entries: dress.entries, source: 'venue' } : layoutFor(pitch, layouts, catalog);
  // the hero grounds have a real arena (stands.js + standplans.js): seats all round, roofs, people at the boards. Career venues lay out their own
  const arenaMod = dress ? null : await again(() => Promise.all([import('./stands.js'), import('./standplans.js')])).catch(() => null);
  const plan = arenaMod ? (own && own.plan) || arenaMod[1].planOf(pitch) : null;
  const entries = thinEntries(plan ? arenaMod[0].applyPlan(plan, layout.entries) : layout.entries, quality.propDensity ?? 1);

  const [ground, goals, props, hazards, stands] = await Promise.all([
    buildPitch(pitch, quality),
    buildGoals(entries.filter((e) => e.prop === 'goal'), quality),
    buildProps({ pitch, entries, catalog, quality, night, skip: new Set(['goal']) }),
    buildHazards(pitch, catalog),
    plan ? arenaMod[0].buildStands({ pitch, plan, quality, night, assets }).catch((e) => { console.warn('[hk:stage] stands failed', e); return null; }) : null,
  ]);
  if (stands) Object.assign(props.anchors, stands.anchors, { scoreboard: stands.anchors.screens });
  if (stands) arenaMod[0].paintFences(props, plan);
  let cup = null;           // the trophy beside the centre circle: the final of the cup, only while the opening shot runs
  if (stands && own) {      // as many people as the screen said, at every quality
    const [V, C] = await again(() => Promise.all([import('./venue.js'), import('./crowd.js')]));
    V.seatShares(props.anchors, own.share, C.takenShare(quality.crowdDensity ?? 1));
    if (plan.cup) cup = await V.cupStand(quality).catch(() => null);
  }
  await breathe();
  const sky = buildSky(pitch.look, night);
  // 하늘은 바깥 바닥(구멍 없는 800 m 판)이 화면을 다 덮으면 한 점도 안 보인다. 그 바닥이 이번 그림에 있을 때만
  unseenWhen(sky.mesh, (v) => { const o = ground.outer, k = o.hkSeen, m = o.material; return k !== undefined && k.turn === sky.mesh.hkSeen.turn && !m.transparent && m.depthWrite && m.colorWrite && v.floor(o.matrixWorld.elements[13], 398, 350); });
  const sea = pitch.look.props && pitch.look.props.includes('sea_plane') ? buildSea(pitch.look) : null;
  await breathe();
  const mood = moodIn || (await again(() => import('./crowdmood.js'))).createCrowdMood(pitch.id.length * 977 + pitch.id.charCodeAt(0));
  const crowd = dress ? await dress.people({ mood }) : (pitch.look.crowd || stands) && props.anchors.stand.length
    ? await (await again(() => import('./crowd.js'))).buildCrowd({ stands: props.anchors.stand, standEnd: props.anchors.standEnd, meta: props.anchors.standMeta, staff: props.anchors.staff, density: quality.crowdDensity ?? 1, host: plan && plan.host !== undefined ? plan.host : -1, exact: !!(own && own.exact), pitchId: pitch.id, mood, assets, texMax: quality.textureMaxSize })
    : null;
  // goal confetti · flares · camera flashes (stadium show, crowd part) — literal dynamic import like ambient.js (R11)
  await breathe();
  let cfx = null;
  if (!dress || dress.show.crowdfx) try { cfx = (await again(() => import('./crowdfx.js'))).buildCrowdFx({ crowd, quality, pitch, mood }); } catch (e) { cfx = null; }
  await breathe();
  const board = buildScoreboard(props.anchors.scoreboard);
  await breathe();
  const weather = buildWeather(pitch.look, quality, (own && plan && plan.air) || null);
  // stadium show (STADIUM_SPEC 5): theme life, light/sky cues, beams, pitch pools — behind one literal dynamic import (R11)
  await breathe();
  let show = null;
  try { show = (await again(() => import('./ambient.js'))).buildAmbient({ pitch, quality, night, sky, sea, ground, props, weather, hazards, calm }); } catch (e) { show = null; }
  // event spectacle (STADIUM_SPEC 6): fireworks, gerbs, LED ribbon, jumbotron / ticker — same lazy pattern (R11)
  await breathe();
  let dir = null;
  if (!dress || dress.show.director) try { dir = (await again(() => import('./director.js'))).buildDirector({ pitch: plan && plan.ads ? { ...pitch, ads: plan.ads } : pitch, quality, night, show, props, crowd, board, text, assets, calm }); } catch (e) { dir = null; console.warn('[hk:stage] stadium director failed', e && e.message); }

  if (dir && dir.boards && dir.boards.ready) await dir.boards.ready;
  root.add(sky.mesh, ground.group, goals.group, props.group, hazards.group, board.group);
  if (stands) root.add(stands.group);
  if (sea) root.add(sea.group);
  if (crowd) root.add(crowd.group);
  if (cfx) root.add(cfx.group);
  if (weather.points) root.add(weather.points);
  if (show) root.add(show.group);
  if (dir) root.add(dir.group);
  if (cup) root.add(cup.mesh);
  if (dress) { await dress.dress({ ground, goals, crowd }); root.add(dress.group); }

  // 다 지었다: 서 있는 소품을 재질마다 한 묶음으로 (17.7절)
  let one = null;
  try { one = await (await again(() => import('./onedraw.js'))).oneDraw(root); } catch (e) { console.warn('[hk:stage] one draw failed', e); }

  const stats = {
    source: layout.source,
    placed: props.stats.placed,
    fallback: props.stats.fallback,
    fallbackIds: props.stats.fallbackIds.slice(),
    goalsFallback: goals.goals.filter((g) => g.fallback).length,
    crowd: crowd ? crowd.count : 0,
    fans: crowd ? crowd.stats.fans : 0,
    cards: crowd ? crowd.stats.cards : 0,
    flashPts: cfx ? cfx.stats.flashPts : 0,
    show: show ? show.info() : null,
    director: dir ? dir.info() : null,
    stands: stands ? stands.stats : null,
  };

  let time = 0;
  // 골의 축포 · 색종이 · 테마 연출 · 전광판은 화면이 넣은 선수에게 넘어갈 때 시작한다 (그 앞에는 공이 든 그물만 보인다). 관중의 환호와 그물은 바로
  let held = null, heldMatch = null, voice = null;      // voice = what the LED ribbon says in this match (venue.js ledVoice)
  const party = (ev, match) => { if (voice) voice.onEvent(ev, match); if (cfx) cfx.onEvent(ev, match); if (show && !(dress && dress.mutes(ev))) show.onEvent(ev, match); if (dir) dir.onEvent(ev, match); };
  const release = () => { const ev = held, m = heldMatch; held = null; heldMatch = null; party(ev, m); };
  return {
    id: pitch.id,
    key: pitch.id + nightKey(night) + (venue ? ':' + venue.key : '') + (own ? ':' + own.key : ''),
    venue, ground: own, pitch, night, root, stats, hazards, weather, goals, crowd, crowdMood: mood, crowdFx: cfx, director: dir, stands, placed: props.placed,
    veil: null,                                                            // 골 보기 동안 감춘 소품 (sight.js). (match) → 아직이면 true, 되돌렸으면 false
    get gust() { return hazards.gust; },
    sync(match) {
      if (held && match && (match.phase !== 'goal' || match.phaseTick >= PARTY_AT)) release();
      if (this.veil && !this.veil(match)) this.veil = null;
      board.sync(match);
      if (dress) dress.sync(match);
      hazards.sync(match, time);
      if (show) show.sync(match);
      if (voice) voice.sync(match);
      if (dir) dir.sync(match);
      if (cup) cup.sync(match);
    },
    /** make(boards) → { onEvent, sync } | null: who speaks on the LED ribbon in this match. The arena is kept between matches, its words are not */
    bill(make) { const b = dir && dir.boards; if (!b) return; b.hold(null); b.words = null; voice = make ? make(b) : null; },
    /** pitch surface under (x, z) for fx (STADIUM_SPEC 7.5): 0 theme · 1 WET (tide band) · 2 SOFT (softSand zone) */
    surfaceAt(x, z) { return hazards.surfaceAt ? hazards.surfaceAt(x, z) : 0; },
    show,
    get goalCam() { return dress ? dress.goalCam : null; },   // 도전 모드 구장의 골 장면 (venuecam.js)
    /** the stage light rig, so the show can cue dims / strobes / gold (stage.js calls this on activate) */
    bindRig(rig) { if (show) { show.bindRig(rig); show.mood = mood; } if (dir) dir.bindRig(rig); },
    onEvent(ev, match) {
      mood.onEvent(ev, match);
      if (held && ev.type === 'phase' && ev.phase !== 'goal') release();      // 'goal' 단계의 사건은 골과 같은 틱에 온다
      if (ev.type === 'goal' && match && match.phase === 'goal' && match.phaseLen > PARTY_AT && match.phaseTick < PARTY_AT) { held = ev; heldMatch = match; }
      else party(ev, match);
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
      if (cfx) cfx.update(dt, worldDt);
      time += dt;
      sky.update(camera, time);
      if (sea) sea.update(time);
      goals.update(worldDt);
      hazards.update(dt);
      weather.update(worldDt, center, hazards.gust.k > 0.01 ? hazards.gust : null);
      if (show) show.update(dt, worldDt, camera, center);
      if (dir) dir.update(dt, worldDt);
      if (stands) stands.update(camera, crowd);   // after the crowd: whatever stands between the camera and the pitch goes
      if (one) one.sync();
    },
    /** c0/c1 kept for the old signature; the crowd reads full colours, dir and ids from match (null = backdrop) */
    setTeams(c0, c1, match = null, keepMood = false) {
      if (crowd) crowd.setTeams(match);         // sections / shirts / tifo from teamcolors.js (the same palette crowdfx and director use)
      if (stands) stands.setTeams(teamPalette(match), crowd ? crowd.homeSign : 1);
      if (cfx) cfx.setTeams(match);
      if (!keepMood) mood.reset(match);
      if (show) show.setTeams(c0, c1);
      if (dir) dir.setTeams(match);
    },
    reset(keepMood = false) { held = null; heldMatch = null; this.bill(null); if (this.veil) { this.veil(null); this.veil = null; } goals.reset(); if (cfx) cfx.clear(); if (!keepMood) mood.reset(null); if (show) show.reset(); if (dir) dir.reset(); },
    setViewport(h, fov) { weather.setViewport(h, fov); if (show) show.setViewport(h, fov); },
    dispose() { if (dir) dir.dispose(); if (crowd) crowd.dispose(); if (stands) stands.dispose(); disposeObject(root); },
  };
}

import './ui/styles.css';
import { Sound } from './audio/Sound';
import { InputManager, type DriverInput } from './core/Input';
import { settings, type DriveMode } from './core/Settings';
import { Simulation, type SessionMode } from './game/Simulation';
import { initPhysics } from './physics/Physics';
import { CameraRig, CAMERA_LABELS, CAMERA_MODES } from './render/CameraRig';
import { Renderer } from './render/Renderer';
import type { RobotDefinition } from './robot/types';
import { SEASONS, loadSeason, seasonInfo } from './seasons';
import type { SeasonDefinition } from './seasons/types';
import { Hud, DRIVE_MODE_LABELS } from './ui/Hud';
import { Menus, type MatchSetup } from './ui/Menus';
import { PauseMenu } from './ui/PauseMenu';
import { Results, type MatchStats } from './ui/Results';

type AppState = 'menu' | 'drive';
const DRIVE_MODES: DriveMode[] = ['field', 'robot', 'camera'];
const PHASE_LABEL = { free: 'FREE DRIVE', pre: 'GET READY', auto: 'AUTO', transition: 'TRANSITION', teleop: 'TELEOP', post: 'FINAL' } as const;

async function boot() {
  const bootEl = document.getElementById('boot')!;
  const bootMsg = bootEl.querySelector('.boot-msg')!;
  await initPhysics();
  bootMsg.textContent = 'Building field…';
  await new Promise((r) => requestAnimationFrame(r));

  const canvas = document.getElementById('viewport') as HTMLCanvasElement;
  const ui = document.getElementById('ui')!;
  const renderer = new Renderer(canvas);
  const input = new InputManager();
  const rig = new CameraRig(renderer.camera, canvas);
  const sound = new Sound();

  let season: SeasonDefinition = await loadSeason(SEASONS[0].id);
  let sim = new Simulation(season, season.robots[0], 'blue', 1, renderer);
  /** Point the menu camera at the season's showcase view (field yaw -> world angle is -yaw). */
  const showcaseView = () => {
    rig.showcaseCenter = -season.showcaseView.yaw;
    rig.showcaseSweep = season.showcaseView.sweep;
    rig.showcaseBounds = { x: season.field.length / 2 - 0.4, z: season.field.width / 2 - 0.4 };
  };
  showcaseView();
  let state: AppState = 'menu';
  let setup: MatchSetup = { mode: 'match', alliance: 'blue', station: 1, autoId: null, camera: 'driver' };
  let stats: MatchStats = { shots: 0, scored: 0, intakes: 0, topSpeed: 0 };
  let lastClock = -1;
  let endgameAnnounced = false;
  let resultsTimer = 0;
  let mapTimer = 0;

  input.attachMouse(canvas, () => state === 'drive' && !sim.paused && rig.mode !== 'orbit');

  const hud = new Hud();
  const pause = new PauseMenu({
    resume: () => (state === 'menu' ? pause.show(false) : setPaused(false)),
    resetRobot: () => {
      sim.resetRobot();
      setPaused(false);
      hud.toast('Robot reset');
    },
    resetField: () => {
      sim.resetPieces();
      setPaused(false);
      hud.toast('Game pieces reset');
    },
    exit: () => enterMenu('title'),
  });
  const results = new Results({
    again: () => startSession(),
    robot: () => enterMenu('robot'),
    menu: () => enterMenu('title'),
  });

  /** Load a season and rebuild the field (keeps the renderer). */
  async function switchSeason(id: string) {
    if (id === sim.season.id) return season;
    const next = await loadSeason(id);
    sim.dispose();
    season = next;
    sim = new Simulation(season, season.robots[0], setup.alliance, setup.station, renderer);
    rig.driverEye.copy(sim.driverEyeWorld);
    showcaseView();
    sim.showcase();
    return season;
  }

  const menus = new Menus(SEASONS, {
    chooseSeason: (id) => switchSeason(id),
    previewRobot: (def: RobotDefinition) => {
      if (def.id !== sim.robotDef.id) sim.setRobot(def);
      sim.showcase();
    },
    start: (robot, s) => {
      setup = s;
      if (robot.id !== sim.robotDef.id) sim.setRobot(robot);
      sim.setStation(s.alliance, s.station);
      sim.autoRoutine = s.autoId ? (season.autos.find((a) => a.id === s.autoId) ?? null) : null;
      rig.setMode(s.camera, cameraTarget());
      startSession();
    },
    openSettings: (tab) => pause.show(true, 'menu', tab),
  });
  ui.append(menus.root, hud.root, pause.root, results.root);

  function enterMenu(screen: 'title' | 'robot') {
    state = 'menu';
    clearTimeout(resultsTimer);
    pause.show(false);
    results.hide();
    sim.paused = false;
    input.enabled = false;
    hud.root.classList.add('hidden');
    rig.showcase = true;
    sim.startSession('free');
    sim.showcase();
    menus.show(screen === 'robot' && menus.season ? 'robot' : 'title');
  }

  function startSession() {
    clearTimeout(resultsTimer);
    results.hide();
    pause.show(false);
    sim.paused = false;
    sim.startSession(setup.mode as SessionMode);
    stats = { shots: 0, scored: 0, intakes: 0, topSpeed: 0 };
    lastClock = -1;
    endgameAnnounced = false;
    state = 'drive';
    menus.hide();
    hud.root.classList.remove('hidden');
    rig.showcase = false;
    rig.driverEye.copy(sim.driverEyeWorld);
    rig.setMode(rig.mode, cameraTarget());
    input.enabled = true;
    canvas.focus();
    if (setup.mode === 'free') hud.toast(`${DRIVE_MODE_LABELS[settings.get().driveMode]} · ${CAMERA_LABELS[rig.mode]}`);
  }

  function setPaused(p: boolean) {
    sim.paused = p;
    input.enabled = !p;
    pause.show(p);
  }

  const cameraTarget = () => ({ position: sim.robot.visualPosition, yaw: sim.robot.visualYaw });

  const applySettings = () => {
    const s = settings.get();
    renderer.setShadowQuality(s.shadows);
    renderer.setEffects(s.effects);
    renderer.camera.fov = s.fov;
    renderer.camera.updateProjectionMatrix();
    sound.setVolume(s.volume);
  };
  settings.subscribe(applySettings);
  applySettings();

  function handleActions() {
    for (const { action: a, pad } of input.pollActions()) {
      if (state === 'menu') {
        if (pause.open) {
          if (a === 'pause' || (pad && a === 'cycleMode')) pause.show(false);
          continue;
        }
        if (!pad) continue; // keyboard navigation is handled by the menus' DOM listeners
        const nav = { levelUp: 'up', levelDown: 'down', cycleDriveMode: 'left', cycleCamera: 'right', confirm: 'confirm', cycleMode: 'back', pause: 'back' } as const;
        const d = nav[a as keyof typeof nav];
        if (d) menus.nav(d);
        continue;
      }
      if (results.open) {
        if (a === 'confirm') startSession();
        if (a === 'pause') enterMenu('title');
        continue;
      }
      if (a === 'pause') {
        setPaused(!sim.paused);
        continue;
      }
      if (sim.paused) continue;
      switch (a) {
        case 'cycleCamera': {
          const next = CAMERA_MODES[(CAMERA_MODES.indexOf(rig.mode) + 1) % CAMERA_MODES.length];
          rig.setMode(next, cameraTarget());
          hud.toast(`Camera · ${CAMERA_LABELS[next]}`);
          break;
        }
        case 'cycleDriveMode': {
          const cur = settings.get().driveMode;
          const next = DRIVE_MODES[(DRIVE_MODES.indexOf(cur) + 1) % DRIVE_MODES.length];
          settings.set('driveMode', next);
          hud.toast(DRIVE_MODE_LABELS[next]);
          break;
        }
        case 'zeroGyro':
          sim.zeroGyro();
          hud.toast('Gyro zeroed');
          break;
        case 'resetRobot':
          sim.resetRobot();
          hud.toast('Robot reset');
          break;
        case 'toggleHelp':
          hud.toggleHelp();
          break;
        case 'climb':
          sim.requestClimb();
          break;
        case 'stowIntake':
          sim.requestStow();
          break;
        case 'cycleMode':
          sim.requestCycle();
          break;
        case 'level1':
        case 'level2':
        case 'level3':
        case 'level4':
          sim.level = Number(a.slice(5));
          break;
        case 'levelUp':
          sim.level = Math.min(4, sim.level + 1);
          break;
        case 'levelDown':
          sim.level = Math.max(1, sim.level - 1);
          break;
      }
    }
  }

  function handleSimEvents() {
    const evs = sim.events;
    sim.events = [];
    if (state !== 'drive') return;
    for (const e of evs) {
      switch (e.type) {
        case 'score':
          hud.scorePop(`+${e.points} ${e.label}`, e.alliance);
          sound.play(e.points >= 5 ? 'bigScore' : 'score');
          if (e.alliance === sim.alliance && !/Leave|Park|Onstage|Cage|Tower|Level/i.test(e.label)) stats.scored++;
          break;
        case 'shot':
        case 'place':
          sound.play('shot');
          stats.shots++;
          break;
        case 'eject':
          sound.play('feed');
          break;
        case 'intake':
          sound.play('intake');
          stats.intakes++;
          break;
        case 'feed':
          sound.play('feed');
          break;
        case 'amplify':
          if (e.on) {
            sound.play('amplify');
            hud.splash('AMPLIFIED');
          }
          break;
        case 'banner':
          hud.splash(e.text, e.tone === 'red' ? 'red' : '');
          sound.play('endgame');
          break;
        case 'mode':
          hud.toast(e.label);
          break;
        case 'climb-start':
          sound.play('climb');
          break;
        case 'climb-fail':
        case 'fail':
          sound.play('fail');
          hud.toast(e.label);
          break;
        case 'climbed':
          hud.toast(e.label ?? 'Climbed!');
          break;
        case 'trap':
          stats.shots++;
          break;
        case 'phase':
          if (e.phase === 'auto') {
            sound.play('start');
            hud.splash('AUTO');
          } else if (e.phase === 'transition') sound.play('beep');
          else if (e.phase === 'teleop') {
            sound.play('start');
            hud.splash('TELEOP');
          } else if (e.phase === 'post') {
            sound.play('buzzer');
            hud.splash('MATCH OVER', 'red');
            resultsTimer = window.setTimeout(() => {
              results.show({
                alliance: sim.alliance,
                blue: sim.rules.score('blue'),
                red: sim.rules.score('red'),
                stats,
                title: `${sim.season.year} ${sim.season.name}`,
                robot: `${sim.robotDef.teamNumber} · ${sim.robotDef.robotName}`,
                rps: sim.rules.rankingPoints?.(sim.alliance) ?? [],
              });
            }, 1800);
          }
          break;
      }
    }
  }

  let last = performance.now();
  let lastInput: DriverInput = input.read(settings.get());
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleActions();
    const s = settings.get();
    const alpha = sim.update(dt, () => {
      lastInput = input.read(s);
      return { driver: lastInput, settings: s, mode: s.driveMode, cameraYaw: rig.viewYaw };
    });
    sim.syncVisuals(alpha, dt);
    // The title's text covers the left of the screen; the robot-select preview is the middle gap.
    rig.showcaseFrame = menus.screen === 'title' ? 0.45 : 0;
    rig.update(cameraTarget(), dt);
    handleSimEvents();

    const t = sim.robot.telemetry;
    const m = sim.match;
    const mh = sim.robot.mech.hud();
    sound.update({
      speed: t.speed,
      maxSpeed: sim.robot.drivetrain.maxSpeed,
      omega: t.omega,
      flywheel: lastInput.shoot && mh.held.length > 0 ? 1 : 0,
      intake: lastInput.intake,
      active: state === 'drive' && !sim.paused,
    });

    if (state === 'drive') {
      stats.topSpeed = Math.max(stats.topSpeed, t.speed);
      const clock = m.clock;
      if (m.phase === 'pre' && clock !== lastClock) sound.play('beep');
      lastClock = clock;
      if (m.endgame && !endgameAnnounced) {
        endgameAnnounced = true;
        sound.play('endgame');
        hud.splash('ENDGAME');
      }
      hud.update({
        seasonLabel: `${sim.season.year} ${sim.season.name}`,
        alliance: sim.alliance,
        teamNumber: sim.robotDef.teamNumber,
        robotName: sim.robotDef.robotName,
        phase: m.endgame ? 'ENDGAME' : PHASE_LABEL[m.phase],
        clockSeconds: clock,
        countdown: m.phase === 'pre' ? clock : null,
        endgame: m.endgame,
        scores: { blue: sim.rules.score('blue').total, red: sim.rules.score('red').total },
        status: sim.rules.status(sim.alliance),
        mech: mh,
        level: sim.level,
        levelLabels: sim.season.levelLabels,
        autoBanner: m.phase === 'auto' && sim.auto ? `AUTONOMOUS · ${sim.auto.routine.name}` : null,
        speed: t.speed,
        maxSpeed: sim.robot.drivetrain.maxSpeed,
        heading: t.heading,
        driveMode: s.driveMode,
        camera: rig.mode,
        gamepad: input.gamepadConnected(),
        wheels: sim.robot.drivetrain.wheels,
        modules: sim.robot.drivetrain.positions,
        showModules: s.showModuleOverlay,
        brakeLock: lastInput.brakeLock,
        precision: lastInput.precision,
        controls: sim.season.controls ?? [],
      });
      mapTimer -= dt;
      if (mapTimer <= 0) {
        mapTimer = 0.06;
        const pieces = [];
        for (const p of sim.pieces) {
          if (!p.active) continue;
          const f = p.fieldPos();
          pieces.push({ x: f.x, y: f.y, color: p.type.color });
        }
        hud.drawMap({
          length: sim.season.field.length,
          width: sim.season.field.width,
          alliance: sim.alliance,
          robot: sim.robot.pose,
          robotSize: sim.robotDef.frameLength + 2 * sim.robotDef.bumperThickness,
          pieces,
          shapes: sim.season.minimap ?? [],
        });
      }
    }
    renderer.render();
    requestAnimationFrame(frame);
  }

  rig.driverEye.copy(sim.driverEyeWorld);
  enterMenu('title');
  requestAnimationFrame(frame);
  bootEl.classList.add('done');

  // Debug / test hook.
  const hook = {
    get sim() {
      return sim;
    },
    get state() {
      return state;
    },
    get camera() {
      return rig.mode;
    },
    get results() {
      return results.open;
    },
    get menus() {
      return menus;
    },
    renderer,
    rig,
    seasons: SEASONS.map((s) => s.id),
    info: seasonInfo,
  };
  (window as unknown as Record<string, unknown>).__sim = hook;
  (window as unknown as Record<string, unknown>).__loadSeason = (id: string) => switchSeason(id);
}

boot().catch((err) => {
  console.error(err);
  const msg = document.querySelector('#boot .boot-msg');
  if (msg) msg.textContent = `Failed to start: ${err instanceof Error ? err.message : String(err)}`;
});

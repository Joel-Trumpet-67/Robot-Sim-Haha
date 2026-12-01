import './ui/styles.css';
import { Sound } from './audio/Sound';
import { InputManager, type DriverInput } from './core/Input';
import { settings, type DriveMode } from './core/Settings';
import { Simulation, type SessionMode } from './game/Simulation';
import { initPhysics } from './physics/Physics';
import { CameraRig, CAMERA_LABELS, CAMERA_MODES } from './render/CameraRig';
import { Renderer } from './render/Renderer';
import { SEASONS, loadSeason } from './seasons';
import { Hud, DRIVE_MODE_LABELS } from './ui/Hud';
import { MainMenu, type MenuSelection } from './ui/MainMenu';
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

  let season = await loadSeason(SEASONS[0].id);
  let selection: MenuSelection = { seasonId: season.id, robotId: season.robots[0].id, alliance: 'blue', station: 1, mode: 'match' };
  const robotById = (id: string) => season.robots.find((r) => r.id === id) ?? season.robots[0];
  let sim = new Simulation(season, robotById(selection.robotId), selection.alliance, selection.station, renderer);
  let state: AppState = 'menu';
  let stats: MatchStats = { shots: 0, scored: 0, intakes: 0, topSpeed: 0 };
  let lastClock = -1;
  let endgameAnnounced = false;
  let resultsTimer = 0;

  input.attachMouse(canvas, () => state === 'drive' && !sim.paused && rig.mode !== 'orbit');

  const hud = new Hud();
  const pause = new PauseMenu({
    resume: () => setPaused(false),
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
    exit: () => enterMenu(),
  });
  const results = new Results({
    again: () => startSession(selection.mode),
    free: () => startSession('free'),
    menu: () => enterMenu(),
  });

  const rebuildIfNeeded = (s: MenuSelection) => {
    if (s.seasonId !== sim.season.id) {
      sim.dispose();
      sim = new Simulation(season, robotById(s.robotId), s.alliance, s.station, renderer);
    } else {
      if (s.robotId !== sim.robotDef.id) sim.setRobot(robotById(s.robotId));
      if (s.alliance !== sim.alliance || s.station !== sim.station) sim.setStation(s.alliance, s.station);
    }
    rig.driverEye.copy(sim.driverEyeWorld);
  };

  const menu = new MainMenu(
    SEASONS,
    season.robots,
    selection,
    (s) => {
      selection = s;
      rebuildIfNeeded(s);
      sim.showcase();
    },
    (s) => startDrive(s),
  );
  ui.append(menu.root, hud.root, pause.root, results.root);

  function enterMenu() {
    state = 'menu';
    pause.show(false);
    results.hide();
    sim.paused = false;
    input.enabled = false;
    hud.root.classList.add('hidden');
    menu.root.classList.remove('hidden');
    rig.showcase = true;
    sim.startSession('free');
    sim.showcase();
  }

  function startDrive(s: MenuSelection) {
    selection = s;
    rebuildIfNeeded(s);
    startSession(s.mode);
  }

  function startSession(mode: SessionMode) {
    clearTimeout(resultsTimer);
    results.hide();
    pause.show(false);
    sim.paused = false;
    sim.startSession(mode);
    stats = { shots: 0, scored: 0, intakes: 0, topSpeed: 0 };
    lastClock = -1;
    endgameAnnounced = false;
    state = 'drive';
    menu.root.classList.add('hidden');
    hud.root.classList.remove('hidden');
    rig.showcase = false;
    rig.setMode(rig.mode, cameraTarget());
    input.enabled = true;
    canvas.focus();
    if (mode === 'free') hud.toast(`${DRIVE_MODE_LABELS[settings.get().driveMode]} · ${CAMERA_LABELS[rig.mode]}`);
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
    renderer.camera.fov = s.fov;
    renderer.camera.updateProjectionMatrix();
    sound.setVolume(s.volume);
  };
  settings.subscribe(applySettings);
  applySettings();

  function handleActions() {
    for (const a of input.pollActions()) {
      if (state === 'menu') {
        if (a === 'confirm') startDrive(menu.selection);
        continue;
      }
      if (results.open) {
        if (a === 'confirm') startSession(selection.mode);
        if (a === 'pause') enterMenu();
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
        case 'cycleMode':
          sim.requestCycle();
          break;
        case 'level1':
        case 'level2':
        case 'level3':
        case 'level4':
          sim.level = Number(a.slice(5));
          hud.toast(`Level ${sim.level}`);
          break;
        case 'levelUp':
          sim.level = Math.min(4, sim.level + 1);
          hud.toast(`Level ${sim.level}`);
          break;
        case 'levelDown':
          sim.level = Math.max(1, sim.level - 1);
          hud.toast(`Level ${sim.level}`);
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
          if (e.alliance === sim.alliance && /Speaker|Amp|Trap/.test(e.label)) stats.scored++;
          break;
        case 'shot':
          sound.play('shot');
          stats.shots++;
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
        case 'place':
          sound.play('shot');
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
              results.show(sim.alliance, sim.rules.score('blue'), sim.rules.score('red'), stats, `${sim.season.year} ${sim.season.name}`);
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
    rig.update(cameraTarget(), dt);
    handleSimEvents();

    const t = sim.robot.telemetry;
    const m = sim.match;
    const mh = sim.robot.mech.hud();
    sound.update({
      speed: t.speed,
      maxSpeed: sim.robot.drivetrain.maxSpeed,
      omega: t.omega,
      flywheel: lastInput.shoot ? 1 : 0,
      intake: lastInput.intake,
      active: state === 'drive' && !sim.paused,
    });

    if (state === 'drive') {
      stats.topSpeed = Math.max(stats.topSpeed, t.speed);
      // Countdown beeps and endgame warning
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
        phase: m.endgame ? 'ENDGAME' : PHASE_LABEL[m.phase],
        clockSeconds: clock,
        countdown: m.phase === 'pre' ? clock : null,
        endgame: m.endgame,
        scores: { blue: sim.rules.score('blue').total, red: sim.rules.score('red').total },
        status: sim.rules.status(sim.alliance),
        holding: mh.held.length > 0,
        shooter: mh.action,
        speed: t.speed,
        maxSpeed: sim.robot.drivetrain.maxSpeed,
        heading: t.heading,
        omega: t.omega,
        x: t.x,
        y: t.y,
        driveMode: s.driveMode,
        camera: rig.mode,
        inputSource: lastInput.source,
        gamepad: input.gamepadConnected(),
        wheels: sim.robot.drivetrain.wheels,
        modules: sim.robot.drivetrain.positions,
        showModules: s.showModuleOverlay,
        brakeLock: lastInput.brakeLock,
        precision: lastInput.precision,
      });
    }
    renderer.render();
    requestAnimationFrame(frame);
  }

  rig.driverEye.copy(sim.driverEyeWorld);
  enterMenu();
  requestAnimationFrame(frame);
  bootEl.classList.add('done');

  // Debug / test hook.
  (window as unknown as Record<string, unknown>).__sim = {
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
    renderer,
    rig,
  };
}

boot().catch((err) => {
  console.error(err);
  const msg = document.querySelector('#boot .boot-msg');
  if (msg) msg.textContent = `Failed to start: ${err instanceof Error ? err.message : String(err)}`;
});

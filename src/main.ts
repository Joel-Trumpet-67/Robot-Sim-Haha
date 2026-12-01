import './ui/styles.css';
import { InputManager } from './core/Input';
import { settings, type DriveMode } from './core/Settings';
import { Simulation } from './game/Simulation';
import { initPhysics } from './physics/Physics';
import { CameraRig, CAMERA_LABELS, CAMERA_MODES } from './render/CameraRig';
import { Renderer } from './render/Renderer';
import { ROBOTS, getRobot } from './robot/robots';
import { SEASONS, getSeason } from './seasons';
import { Hud, DRIVE_MODE_LABELS } from './ui/Hud';
import { MainMenu, type MenuSelection } from './ui/MainMenu';
import { PauseMenu } from './ui/PauseMenu';

type AppState = 'menu' | 'drive';
const DRIVE_MODES: DriveMode[] = ['field', 'robot', 'camera'];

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

  let selection: MenuSelection = { seasonId: SEASONS[0].id, robotId: ROBOTS[0].id, alliance: 'blue', station: 1 };
  let sim = new Simulation(getSeason(selection.seasonId), getRobot(selection.robotId), selection.alliance, selection.station, renderer);
  let state: AppState = 'menu';
  let practiceStart = 0;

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

  const rebuildIfNeeded = (s: MenuSelection) => {
    if (s.seasonId !== sim.season.id || s.robotId !== sim.robotDef.id) {
      sim.dispose();
      sim = new Simulation(getSeason(s.seasonId), getRobot(s.robotId), s.alliance, s.station, renderer);
    } else if (s.alliance !== sim.alliance || s.station !== sim.station) {
      sim.setStation(s.alliance, s.station);
    }
    rig.driverEye.copy(sim.driverEyeWorld);
  };

  const menu = new MainMenu(
    SEASONS,
    ROBOTS,
    selection,
    (s) => {
      selection = s;
      rebuildIfNeeded(s);
      sim.showcase();
    },
    (s) => startDrive(s),
  );
  ui.append(menu.root, hud.root, pause.root);

  function enterMenu() {
    state = 'menu';
    pause.show(false);
    sim.paused = false;
    input.enabled = false;
    hud.root.classList.add('hidden');
    menu.root.classList.remove('hidden');
    rig.showcase = true;
    sim.showcase();
    sim.resetPieces();
  }

  function startDrive(s: MenuSelection) {
    selection = s;
    rebuildIfNeeded(s);
    sim.resetRobot();
    sim.resetPieces();
    practiceStart = sim.simTime;
    state = 'drive';
    menu.root.classList.add('hidden');
    hud.root.classList.remove('hidden');
    rig.showcase = false;
    rig.setMode(rig.mode, cameraTarget());
    input.enabled = true;
    canvas.focus();
    hud.toast(`${DRIVE_MODE_LABELS[settings.get().driveMode]} · ${CAMERA_LABELS[rig.mode]}`);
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
  };
  settings.subscribe(applySettings);
  applySettings();

  function handleActions() {
    for (const a of input.pollActions()) {
      if (state === 'menu') {
        if (a === 'confirm') startDrive(menu.selection);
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
      }
    }
  }

  let last = performance.now();
  let lastInput = input.read(settings.get());
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleActions();
    const s = settings.get();
    const alpha = sim.update(dt, (pdt) => {
      lastInput = input.read(s);
      return sim.buildRequest(lastInput, s, s.driveMode, rig.viewYaw, pdt);
    });
    sim.syncVisuals(alpha);
    rig.update(cameraTarget(), dt);

    if (state === 'drive') {
      const t = sim.robot.telemetry;
      hud.update({
        seasonLabel: `${sim.season.year} ${sim.season.name}`,
        alliance: sim.alliance,
        modeLabel: 'FREE DRIVE',
        clockSeconds: sim.simTime - practiceStart,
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
        modules: sim.robotDef.drivetrain.modules,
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

  // Debug / test hook (read-only views + a way to drive headlessly).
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
    renderer,
  };
}

boot().catch((err) => {
  console.error(err);
  const msg = document.querySelector('#boot .boot-msg');
  if (msg) msg.textContent = `Failed to start: ${err instanceof Error ? err.message : String(err)}`;
});

import * as THREE from 'three';
import type { FieldFrame } from '../util/coords';
import type { Pose2d } from '../seasons/types';
import { toFieldFrame } from './mechanism';

export interface TransferablePiece {
  held: boolean;
  fieldPos(): { x: number; y: number; h: number };
  beginTransfer(): void;
  beginTransferAt?(pos: THREE.Vector3): void;
  moveTransferTo(pos: THREE.Vector3): void;
  finishTransfer(): void;
}

/**
 * Moves a piece between mechanism positions. Robot-local destinations follow the robot; field
 * destinations stay fixed. The piece stays active and visible throughout the transfer.
 */
export class PieceTransfer<T extends TransferablePiece = TransferablePiece> {
  private moving: {
    piece: T;
    start: { x: number; y: number; h: number };
    target: { x: number; y: number; h: number };
    targetSpace: 'robot' | 'field';
    elapsed: number;
    duration: number;
  } | null = null;
  private readonly worldPos = new THREE.Vector3();

  get active() {
    return this.moving !== null;
  }

  begin(
    piece: T,
    pose: Pose2d,
    frame: FieldFrame,
    target: { x: number; y: number; h: number },
    duration: number,
    options: { targetSpace?: 'robot' | 'field'; start?: { x: number; y: number; h: number } } = {},
  ) {
    if (this.moving) return false;
    const start = options.start ?? piece.fieldPos();
    if (options.start && piece.beginTransferAt) {
      frame.toWorld(start.x, start.y, start.h, this.worldPos);
      piece.beginTransferAt(this.worldPos);
    } else piece.beginTransfer();
    this.moving = {
      piece,
      start,
      target,
      targetSpace: options.targetSpace ?? 'robot',
      elapsed: 0,
      duration: Math.max(duration, 1 / 120),
    };
    this.move(0, pose, frame, target);
    return true;
  }

  update(dt: number, pose: Pose2d, frame: FieldFrame, storage: { x: number; y: number; h: number }): T | null {
    const moving = this.moving;
    if (!moving) return null;
    moving.elapsed = Math.min(moving.duration, moving.elapsed + dt);
    const t = moving.elapsed / moving.duration;
    this.move(t, pose, frame, storage);
    if (t < 1) return null;
    this.moving = null;
    return moving.piece;
  }

  cancel() {
    if (!this.moving) return;
    this.moving.piece.finishTransfer();
    this.moving.piece.held = false;
    this.moving = null;
  }

  private move(t: number, pose: Pose2d, frame: FieldFrame, storage: { x: number; y: number; h: number }) {
    const moving = this.moving;
    if (!moving) return;
    const destination = moving.targetSpace === 'field' ? moving.target : storage;
    const target = moving.targetSpace === 'field' ? destination : toFieldFrame(pose, destination.x, destination.y);
    const smooth = t * t * (3 - 2 * t);
    const x = moving.start.x + (target.x - moving.start.x) * smooth;
    const y = moving.start.y + (target.y - moving.start.y) * smooth;
    const h = moving.start.h + (destination.h - moving.start.h) * smooth;
    frame.toWorld(x, y, h, this.worldPos);
    moving.piece.moveTransferTo(this.worldPos);
  }
}

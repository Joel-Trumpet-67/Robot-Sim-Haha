import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FieldFrame } from '../src/util/coords';
import { PieceTransfer, type TransferablePiece } from '../src/robot/PieceTransfer';

class TestPiece implements TransferablePiece {
  position = { x: 1, y: 2, h: 0.1 };
  transferring = false;
  stored = false;
  held = false;

  constructor(private readonly frame: FieldFrame) {}

  fieldPos() {
    return this.position;
  }

  beginTransfer() {
    this.transferring = true;
  }

  moveTransferTo(pos: THREE.Vector3) {
    const field = this.frame.fromWorld(pos.x, pos.z);
    this.position = { ...field, h: pos.y };
  }

  finishTransfer() {
    this.transferring = false;
    this.stored = true;
    this.held = true;
  }
}

describe('piece intake transfer', () => {
  it('moves a piece through the intake over time before storing it', () => {
    const frame = new FieldFrame({ length: 5, width: 5 });
    const piece = new TestPiece(frame);
    const transfer = new PieceTransfer<TestPiece>();
    const pose = { x: 2, y: 2, heading: 0 };

    expect(transfer.begin(piece, pose, frame, { x: 0.5, y: 0, h: 0.4 }, 1)).toBe(true);
    transfer.update(0.5, pose, frame, { x: 0.5, y: 0, h: 0.4 });

    expect(piece.transferring).toBe(true);
    expect(piece.stored).toBe(false);
    expect(piece.position.x).toBeCloseTo(1.75);
    expect(piece.position.h).toBeCloseTo(0.25);

    expect(transfer.update(0.5, pose, frame, { x: 0.5, y: 0, h: 0.4 })).toBe(piece);
    piece.finishTransfer();
    expect(piece.position.x).toBeCloseTo(2.5);
    expect(piece.stored).toBe(true);
    expect(transfer.active).toBe(false);
  });
});

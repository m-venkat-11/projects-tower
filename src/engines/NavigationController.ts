import type { NavigationInputState } from '../types/worldport';

export function createInitialInputState(): NavigationInputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    sprint: false,
    joystickX: 0,
    joystickY: 0,
  };
}

export class NavigationController {
  private input: NavigationInputState = createInitialInputState();

  getInput(): NavigationInputState {
    return { ...this.input };
  }

  handleKeyChange(code: string, pressed: boolean): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = pressed;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = pressed;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = pressed;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = pressed;
        break;
      case 'KeyQ':
      case 'Space':
        this.input.up = pressed;
        break;
      case 'KeyC':
        this.input.down = pressed;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = pressed;
        break;
      default:
        break;
    }
  }

  setVirtualJoystick(x: number, y: number): void {
    this.input.joystickX = Math.max(-1, Math.min(1, x));
    this.input.joystickY = Math.max(-1, Math.min(1, y));
  }

  resetInput(): void {
    this.input = createInitialInputState();
  }

  getMovementVector(): { forward: number; strafe: number; vertical: number; speedMultiplier: number } {
    const keyForward = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0);
    const keyStrafe = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const vertical = (this.input.up ? 1 : 0) - (this.input.down ? 1 : 0);

    return {
      forward: Math.max(-1, Math.min(1, keyForward + this.input.joystickY)),
      strafe: Math.max(-1, Math.min(1, keyStrafe + this.input.joystickX)),
      vertical,
      speedMultiplier: this.input.sprint ? 2.15 : 1,
    };
  }
}

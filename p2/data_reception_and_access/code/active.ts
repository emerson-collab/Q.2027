import { type SetValue } from '../../shared/code/technical.ts';
export interface ReceivingStage {
  write(set: SetValue): void;
  read(): SetValue;
  /** Verify the staged Active selection before publishing it, with rollback on failure. */
  activate(set: SetValue, verify_current: () => void): void;
  abort(): void;
}
export interface ReceivingStore { current(): SetValue | undefined; begin(): ReceivingStage }
export interface ActiveRef { readonly value: SetValue }

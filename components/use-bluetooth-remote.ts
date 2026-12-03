'use client';

import { useEffect, useRef } from 'react';
import type { TeamId } from '../lib/domain';
import {
  REMOTE_CONFIRM_GRACE_MS,
  REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS,
  classifyRemoteGesture,
  resolveRemoteCommand,
  type RemoteCommand,
  type RemoteGestureThresholds,
} from '../lib/remote-input';

type ActivePenContact = {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
};

type UseBluetoothRemoteOptions = {
  enabled: boolean;
  team: TeamId | null;
  thresholds?: RemoteGestureThresholds | null;
  hasPendingConfirmation: boolean;
  isBusy: boolean;
  onCommand: (command: RemoteCommand) => void;
};

/**
 * Listens for Bluetooth remote pen-pointer gestures in capture phase on the
 * live scoreboard, suppressing remote-generated synthetic clicks and scroll
 * gestures without affecting ordinary finger touch or mouse interactions.
 */
export function useBluetoothRemote({
  enabled,
  team,
  thresholds,
  hasPendingConfirmation,
  isBusy,
  onCommand,
}: UseBluetoothRemoteOptions): void {
  const onCommandRef = useRef(onCommand);
  const teamRef = useRef(team);
  const thresholdsRef = useRef(thresholds);
  const hasPendingConfirmationRef = useRef(hasPendingConfirmation);
  const isBusyRef = useRef(isBusy);
  const confirmOpenedAtRef = useRef(0);
  const activePenRef = useRef<ActivePenContact | null>(null);
  const suppressClickUntilRef = useRef(0);

  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    teamRef.current = team;
  }, [team]);

  useEffect(() => {
    thresholdsRef.current = thresholds;
  }, [thresholds]);

  useEffect(() => {
    isBusyRef.current = isBusy;
  }, [isBusy]);

  useEffect(() => {
    const wasOpen = hasPendingConfirmationRef.current;
    hasPendingConfirmationRef.current = hasPendingConfirmation;
    if (hasPendingConfirmation && !wasOpen) {
      confirmOpenedAtRef.current = performance.now();
    } else if (!hasPendingConfirmation) {
      confirmOpenedAtRef.current = 0;
    }
  }, [hasPendingConfirmation]);

  useEffect(() => {
    if (!enabled) {
      activePenRef.current = null;
      suppressClickUntilRef.current = 0;
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      if (event.pointerType !== 'pen') {
        // Real finger or mouse interaction cancels any pending synthetic-click suppression.
        suppressClickUntilRef.current = 0;
        return;
      }

      activePenRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTime: performance.now(),
      };
      suppressClickUntilRef.current = performance.now() + REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS;
      event.preventDefault();
    };

    const handlePointerMove = (event: PointerEvent) => {
      const active = activePenRef.current;
      if (!active || event.pointerId !== active.pointerId) return;
      event.preventDefault();
    };

    const handlePointerUp = (event: PointerEvent) => {
      const active = activePenRef.current;
      if (!active || event.pointerId !== active.pointerId) return;

      const now = performance.now();
      const dx = event.clientX - active.startX;
      const dy = event.clientY - active.startY;
      const durationMs = now - active.startTime;

      activePenRef.current = null;
      suppressClickUntilRef.current = now + REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS;
      event.preventDefault();

      const activeTeam = teamRef.current;
      if (!activeTeam || isBusyRef.current) return;

      const gesture = classifyRemoteGesture({ dx, dy, durationMs }, thresholdsRef.current ?? undefined);
      const pendingConfirm = hasPendingConfirmationRef.current;
      const confirmReady = pendingConfirm
        && now - confirmOpenedAtRef.current >= REMOTE_CONFIRM_GRACE_MS;

      const command = resolveRemoteCommand({
        gesture,
        team: activeTeam,
        hasPendingConfirmation: pendingConfirm,
        confirmReady,
      });
      if (command) {
        onCommandRef.current(command);
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      const active = activePenRef.current;
      if (!active || event.pointerId !== active.pointerId) return;
      activePenRef.current = null;
      suppressClickUntilRef.current = performance.now() + REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!activePenRef.current) return;
      if (event.cancelable) {
        event.preventDefault();
      }
    };

    const handleClick = (event: MouseEvent) => {
      if (performance.now() > suppressClickUntilRef.current) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('pointermove', handlePointerMove, { capture: true });
    window.addEventListener('pointerup', handlePointerUp, { capture: true });
    window.addEventListener('pointercancel', handlePointerCancel, { capture: true });
    window.addEventListener('touchmove', handleTouchMove, { capture: true, passive: false });
    window.addEventListener('click', handleClick, { capture: true });

    return () => {
      activePenRef.current = null;
      suppressClickUntilRef.current = 0;
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointermove', handlePointerMove, { capture: true });
      window.removeEventListener('pointerup', handlePointerUp, { capture: true });
      window.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
      window.removeEventListener('touchmove', handleTouchMove, { capture: true });
      window.removeEventListener('click', handleClick, { capture: true });
    };
  }, [enabled]);
}

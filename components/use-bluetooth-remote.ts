'use client';

import { useEffect, useRef } from 'react';
import type { TeamId } from '../lib/domain';
import { listenForIphoneRemote, remotePlatform } from '../lib/iphone-remote-input';
import {
  REMOTE_CONFIRM_GRACE_MS,
  REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS,
  classifyRemoteGesture,
  shouldSuppressRemoteClick,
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
 * Routes iPhone wheel/touch input or existing Android pen gestures on the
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
  const lastPenReleaseRef = useRef<{ x: number; y: number } | null>(null);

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
      lastPenReleaseRef.current = null;
      return;
    }

    if (remotePlatform(navigator.userAgent) === 'iphone') {
      return listenForIphoneRemote(window, (gesture) => {
        const activeTeam = teamRef.current;
        if (!activeTeam || isBusyRef.current) return;
        const pendingConfirm = hasPendingConfirmationRef.current;
        const command = resolveRemoteCommand({
          gesture,
          team: activeTeam,
          hasPendingConfirmation: pendingConfirm,
          confirmReady: pendingConfirm
            && performance.now() - confirmOpenedAtRef.current >= REMOTE_CONFIRM_GRACE_MS,
        });
        if (command) onCommandRef.current(command);
      });
    }

    // Android and other platforms retain the existing trusted-pen behavior.
    const handlePointerDown = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      if (event.pointerType !== 'pen') {
        // Real finger or mouse interaction cancels any pending synthetic-click suppression.
        suppressClickUntilRef.current = 0;
        lastPenReleaseRef.current = null;
        return;
      }

      lastPenReleaseRef.current = null;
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
      lastPenReleaseRef.current = { x: event.clientX, y: event.clientY };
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

    const handleTouchStart = () => {
      // An actual finger starts a new input stream. Never block its subsequent click.
      suppressClickUntilRef.current = 0;
      lastPenReleaseRef.current = null;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!activePenRef.current) return;
      if (event.cancelable) {
        event.preventDefault();
      }
    };

    const handleClick = (event: MouseEvent) => {
      const lastPenRelease = lastPenReleaseRef.current;
      const nearPenRelease = Boolean(lastPenRelease
        && Math.hypot(event.clientX - lastPenRelease.x, event.clientY - lastPenRelease.y) <= 25);
      const pointerType = 'pointerType' in event ? String(event.pointerType ?? '') : undefined;
      if (!shouldSuppressRemoteClick(
        pointerType,
        performance.now() <= suppressClickUntilRef.current,
        nearPenRelease,
      )) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('pointermove', handlePointerMove, { capture: true });
    window.addEventListener('pointerup', handlePointerUp, { capture: true });
    window.addEventListener('pointercancel', handlePointerCancel, { capture: true });
    window.addEventListener('touchstart', handleTouchStart, { capture: true, passive: true });
    window.addEventListener('touchmove', handleTouchMove, { capture: true, passive: false });
    window.addEventListener('click', handleClick, { capture: true });

    return () => {
      activePenRef.current = null;
      suppressClickUntilRef.current = 0;
      lastPenReleaseRef.current = null;
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointermove', handlePointerMove, { capture: true });
      window.removeEventListener('pointerup', handlePointerUp, { capture: true });
      window.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
      window.removeEventListener('touchstart', handleTouchStart, { capture: true });
      window.removeEventListener('touchmove', handleTouchMove, { capture: true });
      window.removeEventListener('click', handleClick, { capture: true });
    };
  }, [enabled]);
}

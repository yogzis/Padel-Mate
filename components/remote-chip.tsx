'use client';

import { Bluetooth, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copy } from '../copy';
import { normalizeRemoteAssignments, remoteTeamForDevice } from '../lib/activity-roles';
import type { RemoteAssignments, TeamId } from '../lib/domain';

export type RemotePulse = TeamId | 'rejected' | null;

type RemoteChipProps = {
  assignments: RemoteAssignments | undefined;
  deviceId: string;
  userId: string;
  busy: boolean;
  variant: 'dark' | 'light';
  pulse?: RemotePulse;
  onSelect: (team: TeamId | null, force?: boolean) => void;
};

export function RemoteChip({
  assignments,
  deviceId,
  userId,
  busy,
  variant,
  pulse = null,
  onSelect,
}: RemoteChipProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const normalized = normalizeRemoteAssignments(assignments);
  const myTeam = remoteTeamForDevice(normalized, deviceId, userId);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const badgeLabel = myTeam === 'blue'
    ? copy.live.remoteBlue
    : myTeam === 'red'
      ? copy.live.remoteRed
      : copy.live.remoteOff;

  const triggerClassName = [
    'remote-chip-trigger',
    `variant-${variant}`,
    myTeam ? `is-${myTeam}` : 'is-off',
    pulse ? `pulse-${pulse}` : '',
  ].filter(Boolean).join(' ');

  const handleChoose = (team: TeamId | null, force = false) => {
    setOpen(false);
    onSelect(team, force);
  };

  const renderTeamOption = (team: TeamId) => {
    const holder = normalized[team];
    const isMine = myTeam === team;
    const isTakenByOther = Boolean(holder && !isMine);
    const label = team === 'blue' ? copy.live.blueTeam : copy.live.redTeam;

    if (isTakenByOther && holder) {
      return (
        <div key={team} className="remote-option-occupied">
          <span className={`remote-dot ${team}`} />
          <div className="remote-option-copy">
            <strong>{label}</strong>
            <small>{copy.live.remoteInUseBy(holder.deviceLabel)}</small>
          </div>
          <button
            type="button"
            className="remote-takeover-button"
            disabled={busy}
            onClick={() => handleChoose(team, true)}
          >
            {copy.live.remoteTakeOver}
          </button>
        </div>
      );
    }

    return (
      <button
        key={team}
        type="button"
        role="option"
        aria-selected={isMine}
        className={`remote-option ${isMine ? 'selected' : ''}`}
        disabled={busy || isMine}
        onClick={() => handleChoose(team)}
      >
        <span className={`remote-dot ${team}`} />
        <strong>{label}</strong>
        <span className="check-circle">{isMine && <Check size={15} />}</span>
      </button>
    );
  };

  return (
    <div className="remote-chip" ref={rootRef}>
      <button
        type="button"
        className={triggerClassName}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={copy.live.remoteAria}
        title={copy.live.remoteControl}
        onClick={() => setOpen((current) => !current)}
      >
        <Bluetooth size={15} />
        <span>{badgeLabel}</span>
      </button>
      {open && (
        <div className="remote-menu" role="listbox" aria-label={copy.live.remoteControl}>
          <p>{copy.live.remoteHint}</p>
          <button
            type="button"
            role="option"
            aria-selected={myTeam === null}
            className={`remote-option ${myTeam === null ? 'selected' : ''}`}
            disabled={busy || myTeam === null}
            onClick={() => handleChoose(null)}
          >
            <span className="remote-dot off" />
            <strong>{copy.live.remoteOff}</strong>
            <span className="check-circle">{myTeam === null && <Check size={15} />}</span>
          </button>
          {renderTeamOption('blue')}
          {renderTeamOption('red')}
        </div>
      )}
    </div>
  );
}

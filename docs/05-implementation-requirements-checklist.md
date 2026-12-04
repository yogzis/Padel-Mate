# Padel Scoreboard App - Implementation Requirements Checklist

## 1. Product Readiness Checklist

- [x] User must sign in before accessing app data.
- [x] Google Sign-In is available as the MVP auth provider.
- [x] Signup is open: a first-time Google sign-in grants access with no approval step.
- [x] Administrator is identified only by `ADMIN_EMAIL`, with no promote-in-UI path.
- [x] Administrator can list all accounts with their current status.
- [x] Administrator can suspend an account for a set number of days or until lifted.
- [x] Administrator can record an optional reason for a suspension.
- [x] Administrator can restore a suspended account.
- [x] Suspending an account revokes its active sessions immediately.
- [x] A suspended user is refused at sign-in and sees an account-suspended screen.
- [x] A time-limited suspension lifts itself when it expires.
- [x] Administrator cannot suspend their own account.
- [x] Non-administrators are refused by every administration endpoint.
- [x] The admin back control returns to the main app via a full load of `/`.
- [x] Signing in creates a player automatically, with no profile step and no linking step.
- [x] User can generate a single-use invite link that expires 30 minutes after creation.
- [x] Mates shows a live countdown while the unused invite is valid, then only Create invite link when it expires.
- [x] Creating a new invite deletes the player's unused previous invite, and the old link is refused.
- [x] Mate invites use the same share dialog as activity share, with the invite link, Copy, and WhatsApp, and without device slots.
- [x] Mates shows Create invite link, or Show current invite link plus Create new invite when an unused invite has not expired.
- [x] Mates can delete an unused invite; an already-accepted invite cannot be deleted.
- [x] Create new invite confirms before replacing the unused previous link. Cancel leaves the old link valid.
- [x] Opening Mates and Refresh load the unused unexpired invite.
- [x] Opening a valid invite link while signed in shows who sent it and asks to accept or decline.
- [x] Accepting an invite creates the mate relationship both ways.
- [x] After accepting, Go to your mates opens the Mates screen via a full load of `/?screen=mates`.
- [x] Declining an invite consumes the link and does not create a mate relationship.
- [x] Expired, already-used, and self-issued invite links are refused with a clear reason.
- [x] User can view and remove mates.
- [x] Opening the Mates screen fetches the current mate list without a page reload.
- [x] The Mates screen has a Refresh control that runs the same fetch.
- [x] Removing a mate leaves existing shared contexts visible as history.
- [x] New activity is blocked when any registered member is no longer a mate.
- [x] The app offers no way to search or browse other users.
- [x] User fills four match slots from mates and guest slots.
- [x] At least two slots must be registered mates.
- [x] Guest slots play and appear in set logs but never rank.
- [x] A registered player partnered with a guest still earns full points.
- [x] App automatically identifies existing context or creates a new one from the registered players only.
- [ ] Context dashboard displays only the selected context.
- [x] The group leaderboard has an info hint that explains points, guests, columns, and sort order.
- [x] A user only sees contexts they belong to.
- [x] Groups list can be searched by name, sorted, and filtered to All, Can play, or History. A typed search can be cleared from the end of the field.
- [x] Groups list Sort and Filter persist for that user on this device after the first choice.
- [x] History groups show a History tag on the Groups list.
- [x] Groups list scrolls when it has more than 5 rows.
- [x] Mate picker hides people who are not mates with everyone already selected.
- [x] selectContext refuses a lineup that is not a mate clique.
- [x] Context dashboard displays the last 5 numbered activity session set logs by activity number and date. Empty sessions do not occupy that window.
- [ ] Activity cannot start without required configuration.
- [x] Star Point is listed first and selected by default on the activity configuration screen.
- [ ] Every activity configuration setting includes a UI explanation.
- [ ] User can select teams before every set.
- [ ] Players can mix team pairings between sets.
- [ ] UI is designed primarily for mobile phone use.
- [x] Context dashboard cards stay inside the page width with all leaderboard columns and set-log names visible.
- [ ] Live scoreboard supports vertical portrait orientation.
- [ ] Live scoreboard supports horizontal landscape orientation.
- [ ] Live scoreboard displays Blue and Red teams clearly.
- [x] Portrait set score sits on each team's color, with the leader emphasized.
- [ ] Advantage scoring is displayed as A.
- [ ] Advantage is stripped automatically when the other team wins the point.
- [ ] Every live score update is saved to the backend.
- [ ] Live scoreboard shows whether the latest score is saved.
- [ ] Reload restores the latest active score from the backend.
- [ ] User can share an active activity session with another device.
- [ ] Share action can create WhatsApp-friendly or plain-text invite message.
- [x] Creating an activity records the host as accepted.
- [x] Entering a code or opening a share link records consent for a registered member.
- [x] A registered member can accept whether or not they are a live-score controller.
- [x] Start set stays disabled until every registered member has accepted.
- [x] Only the activity owner can select teams, start a set, finish, use the on-screen global undo button, end a set early, and assign controllers.
- [x] The activity owner or a scoring device can confirm or cancel an automatic game or set result. The owner keeps confirm and cancel actions even when they are not a scoring device.
- [x] Assigned controllers can set a Bluetooth remote to Off, Blue, or Red from a collapsible selector on Set Setup and the Live Scoreboard, with mutual exclusion, explicit Take over, and automatic carry-over between sets.
- [x] Bluetooth remote four directional buttons (Up, Down, Left, Right) add one point to the assigned team; Center runs strict own-team undo. Top Round maps to no application command and must not be pressed because it freezes Android outside the app.
- [x] While a game or set confirmation dialog is open, directional remote buttons confirm after the existing 1.2-second grace period; Center cancels immediately; Top Round is ignored.
- [x] Existing remote pen gesture processing preserves the scoped click and scroll prevention for the scoreboard without interfering with ordinary finger touches.
- [x] Screen Wake Lock stays active automatically while on the live scoreboard (Android Chrome and iOS Safari 16.4+).
- [x] Scoreboard requests fullscreen on Start Set's user gesture and once when a live scoreboard is opened; the drawer action toggles fullscreen, respects manual exit, and gracefully handles browsers that disallow fullscreen.
- [x] Android remote synthetic click suppression is restricted to pen-origin clicks; tests cover pen suppression and mouse/touch passthrough.
- [x] Top Round was confirmed to freeze Android outside Padel Mate, so the remote handler is left unchanged and the command mapper ignores Top Round. Mapping tests verify no command during live play or pending confirmations.
- [x] Verify on Asus ROG 8 Pro whether Top Round freezes Android navigation with Padel Mate closed: confirmed on the Home screen. Root cause within Android/remote HID handling remains unverified; do not claim a web-side fix.
- [x] Scoreboard menu consolidates Fullscreen, Sound, History, Share, Leave, score devices and Bluetooth assignment into a two-thirds-width right-side drawer with a seven-second idle timeout.
- [x] Remote-mode scoreboard fits the actual browser viewport without depending on fullscreen; the scores and all main controls remain visible and drawer content can scroll independently.
- [x] Scoreboard drawer includes a live Score size slider (75%–up to 200%), defaulting to the original 100%, persisting locally per device. Both main score numerals resize together, and the slider's effective maximum is restricted by measured score-cell height and available width with margins.
- [x] During slider drag, background and other drawer controls fade nearly transparent while the actively dragged slider and value float above the scoreboard bottom; the seven-second auto-close pauses, and the drawer returns to normal when dragging ends. Layout-safe clamp recalculates on resize/rotation without changing the stored desired percentage.
- [ ] Physically verify the Score size slider, touch-drag preview, opacity restoration, persistence, safe cap and orientation behavior on Android Chrome and iPhone Safari at both small and large viewport heights.
- [ ] Physical-device verification of drawer, non-fullscreen viewport fit, inactivity timer, and on-screen control visibility across Asus and iPhone portrait/landscape.
- [ ] Physical-device confirmation of Center-based remote Undo, arrows-based confirmation, touch behavior and fullscreen UX on Asus ROG 8 Pro and iPhone Safari (where page fullscreen support may be absent).
- [x] Synthesized sound effects play for live score increases, undos, and soft rejected remote actions, with a persisted mute/unmute toggle.
- [x] Set setup shows every registered member as In or Pending. Guests are not listed.
- [x] A live activity the viewer has not accepted offers Join instead of Resume scoring.
- [x] Live activities on the dashboard are listed as the owner's activity. Several may be open in one group.
- [x] A player can be in only one activity at a time.
- [x] The open context dashboard polls every 5 seconds so a newly created activity offers Join without a page reload.
- [x] A browser refresh returns to the last open scoring group unless the user had gone back to Groups or Mates.
- [x] An activity is numbered only after the first set starts. Empty sessions do not take a number.
- [x] A finished or abandoned activity sends the user to that context dashboard instead of leaving them on the activity screen.
- [ ] A second device can join the shared activity session.
- [x] A third registered member can accept without occupying a scoring controller slot.
- [x] Participant Leave asks for confirmation, then revokes consent, pauses the activity, and returns the leaver to the group dashboard.
- [x] Owner Leave asks for confirmation, then closes the activity for everyone; a live set is abandoned with no leaderboard impact.
- [x] Between sets, everyone except the owner stays in the activity lobby with a waiting message.
- [x] The owner can assign live-score controllers from the lobby and from the live scoring chip.
- [ ] Unexpected disconnect reserves the slot for 1-2 minutes and does not pause play.
- [ ] Unconcluded activity with all devices disconnected is abandoned after 3 hours.
- [x] Abandoned activity preserves latest score snapshot without leaderboard impact; an in-progress set is ignored.
- [ ] Score updates on one device appear on the other connected device.
- [ ] Shared session connection status is visible.
- [ ] Current-game score update history is available from the live scoreboard.
- [ ] Current-game history entries use labels such as `Yoni's device`.
- [ ] Game completion requires confirmation.
- [ ] Set completion requires confirmation.
- [ ] Owner can manually end an unfinished set.
- [ ] Manually ended unfinished set asks whether to calculate or disregard.
- [ ] Disregarded unfinished set does not update the leaderboard.
- [ ] Leaderboard updates only after confirmed set completion.

## 2. Engineering Checklist

- [x] Domain types are explicitly defined.
- [x] User-facing sentences live in `copy/en/`, not in JSX or throws.
- [x] A player shares its identifier with the user account, while devices stay separate.
- [x] The player record survives account removal so history keeps its names.
- [x] Guest slot identifiers cannot collide with a real user id.
- [x] Auth providers are modeled separately from user accounts (better-auth `account` table).
- [x] Database schema is created only by Drizzle migrations, never at runtime.
- [x] Authorization guards are centralised and applied to every API route.
- [x] Secrets are kept out of source control and out of `wrangler.jsonc`.
- [x] Deploys are automated from the `production` branch and run migrations first.
- [x] Pull requests into `development` and `production` run lint, tests, and tsc before merge.
- [x] Branch promotion is one-way: feature PRs target `development`, then `development` → `production`, each hop gated by `CI / check`.
- [ ] Scoring engine is separated from UI.
- [x] Context engine creates deterministic context keys.
- [ ] Leaderboard calculation is separated from UI.
- [ ] Backend persistence is handled by a dedicated persistence layer.
- [ ] Local persistence is used only as a recovery cache.
- [ ] Configuration is stored with the activity.
- [ ] Undo uses score history snapshots.
- [ ] Score event saves are idempotent.
- [ ] Active game restore blocks new scoring until complete.
- [ ] In-game persistence does not update set results or individual scoring by itself.
- [ ] Realtime session updates use backend-accepted event ordering.
- [ ] Connected devices converge to the same active score state.
- [ ] Reconnecting devices fetch latest backend state before accepting score input.
- [x] Owner-assigned controllers and exclusive join are enforced in the store.
- [x] Activity consent is stored separately from device presence.
- [x] createActivity re-checks that registered members are still mates of the host.
- [x] selectContext re-checks that registered members form a mate clique.
- [x] setupSet refuses until every registered member has a consent row.
- [x] Activity log retention keeps the latest 5 numbered activity session logs per context. Empty sessions do not occupy that window.
- [ ] Activity log purging does not alter leaderboard aggregates.
- [ ] Invalid state transitions are guarded.
- [ ] Unit tests cover scoring edge cases.
- [ ] Unit tests cover leaderboard calculation.
- [ ] Manual QA covers mobile portrait scoreboard readability.
- [ ] Manual QA covers mobile landscape scoreboard readability.
- [ ] Manual QA covers desktop scoreboard readability as a secondary experience.

## 3. Required Unit Test Cases

### Authentication, Player and Mate Tests

- [ ] Unauthenticated user cannot view contexts.
- [ ] Unauthenticated user cannot view past activities.
- [ ] Unauthenticated user cannot invite or manage mates.
- [ ] Google sign-in creates or loads a user account.
- [x] The configured `ADMIN_EMAIL` is matched case-insensitively and ignoring padding.
- [x] Any other email is denied admin access.
- [x] Nobody is an admin when `ADMIN_EMAIL` is unset.
- [x] The admin role hook overrides the admin plugin's default role.
- [ ] A suspended user is refused at sign-in.
- [ ] An expired suspension allows sign-in again.
- [x] First sign-in creates the player row with the same id as the user.
- [x] Bootstrap recreates a missing player row idempotently.
- [ ] An invite link works exactly once.
- [ ] An expired invite link is refused.
- [ ] A self-issued invite link is refused.

### Context Tests

- [x] Same registered players in different order produce the same context key.
- [x] Different player combination produces a different context key.
- [x] Guest slots do not affect the context key.
- [x] Group list search ignores case and trims the query.
- [x] Can play vs History follows whether every other member is a mate of the viewer.
- [x] Last played sorts never-played groups last.
- [x] Missing or junk group list prefs use Last played and All.
- [x] Picker hides a mate who is not connected to the current selection and keeps a selected mate visible.
- [ ] Fewer than two registered players is refused.
- [ ] Guests receive no leaderboard entry while their partner scores normally.
- [ ] Existing context is reused.
- [ ] Missing context is created.

### Classic Advantage Tests

- [ ] 40-40 plus Blue point becomes Blue A.
- [ ] Blue A plus Blue point creates pending Blue game winner.
- [ ] Blue A plus Red point returns to 40-40.
- [ ] Red A plus Blue point returns to 40-40.

### Golden Point Tests

- [ ] 40-40 plus Blue point creates pending Blue game winner.
- [ ] 40-40 plus Red point creates pending Red game winner.
- [ ] No Advantage state is displayed in Golden Point mode.

### Star Point Tests

- [ ] First lost Advantage returns to 40-40.
- [ ] Second lost Advantage activates Star Point.
- [ ] Star Point plus Blue point creates pending Blue game winner.
- [ ] Star Point plus Red point creates pending Red game winner.

### Game Confirmation Tests

- [ ] Pending game winner does not update set score before confirmation.
- [ ] Confirming game increments set games.
- [ ] Canceling game does not increment set games.
- [ ] Confirming game resets current game score.

### Set Confirmation Tests

- [ ] Pending set winner does not update leaderboard before confirmation.
- [ ] Confirming set updates leaderboard.
- [ ] Canceling set does not update leaderboard.
- [ ] Confirming set allows new set setup.

### Manual Early Set Tests

- [ ] Manual end on unfinished non-tied set shows calculate/disregard/continue options.
- [ ] Calculate partial result chooses the team leading in current set games.
- [ ] Calculate partial result applies individual scoring from the current set score.
- [x] A calculated partial set awards 5 points plus the game difference, not the finished-set 10-point bonus.
- [ ] Disregard closes or discards the set without leaderboard changes.
- [ ] Tied partial score cannot be calculated automatically.
- [ ] Manually calculated set is marked as manual partial in history.

### Backend Persistence Tests

- [ ] Every point tap creates a backend score event.
- [ ] Advantage stripping is saved as the latest backend state.
- [ ] Pending game winner is restored after reload.
- [ ] Pending set winner is restored after reload.
- [ ] Duplicate mutation ID does not apply the same point twice.
- [ ] Failed save shows retry-needed status.
- [ ] Successful retry returns the scoreboard to saved status.
- [ ] Reload during active game restores the latest saved score.
- [ ] Reload blocks new scoring until restore completes.

### Shared Session Tests

- [ ] Host can generate or display a share link or session code.
- [ ] Host can generate a WhatsApp-friendly or plain-text invite message.
- [ ] Second device can join an active activity session.
- [x] Third registered member can accept without becoming a live-score controller.
- [x] Accepting does not by itself grant scoring.
- [x] A person outside the context cannot accept or join.
- [x] A player can be in only one active activity at a time.
- [x] Participant leave revokes consent and pauses until rejoin.
- [x] Owner leave abandons a live set or finishes a non-live activity.
- [ ] Unexpected disconnect reserves the slot for 1-2 minutes.
- [ ] Reconnect during the reservation window reclaims the slot.
- [ ] Reservation expiry allows a different device to join.
- [ ] All devices disconnected for 3 hours marks unconcluded activity as abandoned.
- [ ] Abandoned activity does not update leaderboard automatically.
- [x] Closed activities are not enterable; an in-progress set at abandon is ignored and is not written to the set log.
- [ ] Joined device loads context, activity, teams, set score, game score, and configuration.
- [ ] Point scored on device A appears on device B.
- [ ] Point scored on device B appears on device A.
- [ ] Game confirmation opened on one device appears or is reflected on the other device.
- [ ] Set confirmation opened on one device appears or is reflected on the other device.
- [ ] Scoring device can confirm a pending game or set; a later confirm of the same result is a no-op.
- [ ] Manual partial set conclusion on one device appears or is reflected on the other device.
- [ ] Reconnected device fetches latest backend state before allowing scoring.
- [ ] Near-simultaneous taps from two devices are applied in backend order.
- [ ] Duplicate or stale realtime events are ignored safely.

### History and Retention Tests

- [ ] Current-game history modal shows only the active current game.
- [ ] Accepted members can open the current-game history modal.
- [ ] History entries include timestamp, action, previous score, next score, and user/device label.
- [ ] History entries use signed-in user display names in labels.
- [ ] New game resets the visible current-game history.
- [x] Context Dashboard shows only the latest 5 numbered activity session set logs.
- [ ] Older detailed logs can be purged per context.
- [ ] Current leaderboard totals remain intact after old detailed logs are purged.
- [ ] Set Setup page shows only the current activity session set log.

### Leaderboard Tests

- [ ] 6-0 win gives 16 points to each winning player.
- [ ] 6-3 win gives 13 points to each winning player.
- [ ] 7-5 win gives 12 points to each winning player.
- [x] 4-2 manual partial gives 7 points to each winning player.
- [x] 5-0 manual partial gives 10 points to each winning player.
- [ ] Losing players receive 0 points in MVP formula.
- [ ] Games won, games lost, and differential update correctly.
- [ ] Leaderboard sorting follows the defined sort order.

## 4. UI Acceptance Checklist

- [ ] Primary scoring numbers are large and readable.
- [ ] Blue and Red teams are visually distinct.
- [ ] Player names are visible under each team.
- [ ] Buttons are large enough for touch.
- [x] On phones, Groups and Mates are available from the header menu.
- [x] The signed-in header shows the horizontal Padel Mate lockup.
- [x] Chrome, sign-in, invite, and admin pages show a dark brand footer that reveals at the end of the page and fades out when the user scrolls away. The live scoreboard does not.
- [x] App chrome uses the logo navy and royal blue tokens. The live scoreboard stays dark olive with Blue and Red teams.
- [x] Static UI copy is edited in `copy/en/`, not inside components.
- [x] Chrome focus rings, control borders, and Red Team score text meet WCAG 2.2 AA contrast.
- [ ] Confirmation dialogs clearly state the consequence.
- [ ] The activity configuration screen explains each option.
- [ ] The app prevents starting a set with invalid teams.
- [ ] The Set Setup page displays the current activity session set log.
- [ ] The Context Dashboard displays retained set logs grouped by activity number and date.
- [x] Context dashboard cards stay inside the page width with all leaderboard columns and set-log names visible.
- [ ] Groups list search, sort, and filter stay usable on phones.
- [x] The group leaderboard info icon opens a scoring hint and closes when the user taps outside.
- [ ] The live scoreboard has a clear saved/saving/retry-needed indicator.
- [ ] The live scoreboard has a clear connected/reconnecting/offline indicator.
- [ ] The live scoreboard has a clear score history button.
- [ ] The app clearly warns when the latest score is not safely saved.
- [ ] Color is supported by labels, not used alone.
- [ ] Scoreboard works on mobile portrait.
- [ ] Scoreboard works on mobile landscape.
- [ ] Rotating between portrait and landscape does not reset scoring state.
- [ ] Pending confirmations remain visible after orientation change.
- [ ] Scoreboard works on desktop as a secondary experience.


## Remote Input Diagnostics

- [x] Administrator automatically has access and can grant/revoke diagnostics access per member using the existing grants table.
- [x] The diagnostic page enforces server-side access.
- [x] Guide recording across five usable buttons with the supplied remote photo, animated target, automatic advance, individual recording/clearing, and a protected Stop control. Exclude unsafe Top Round.
- [ ] Physically verify automatic advance, remote click suppression, individual recording, and export on Android and iPhone.
- [x] Record browser-visible pointer, touch, mouse, keyboard, wheel, scroll, input and gamepad signals and their measurements.
- [x] Export JSON with every run, events and browser/device metadata.
- [x] Keep diagnostics within the mobile viewport during recording, prevent arrow/gesture scroll and pull-to-refresh, pin Start/Stop, and show results/export/clear in an idle-only overlay.
- [x] Exclude recorder-control finger touches from measurements and restore per-tab unsent measurements after unexpected reload via sessionStorage (without D1 changes).
- [ ] Validate scrolling suppression and reload recovery physically on Asus ROG Phone 8 Pro and iPhone.
- [x] Retire calibration threshold editor, saved-profile loading and profile-saving API without dropping production data.
- [x] Keep live remote scoring unchanged, with the original Samsung pen-pointer defaults.
- [ ] Compare real exported measurements from Asus ROG Phone 8 Pro, iPhone and Samsung.
- [ ] Decide whether cross-device recognition can be implemented safely after reviewing real recordings.

### iPhone remote integration

- [x] Automatically route iPhone to wheel/touch recognition and retain Android pen recognition.
- [x] Share assignment, own-team undo, confirmation grace and busy handling without persistence changes.
- [x] Replay sanitized iPhone simulator evidence and test click guarding, cancellation and wheel deduplication.
- [ ] Physical acceptance of integrated app: iPhone controls, rapid/held presses, confirmation dialogs, Safari and Android regression.
- [x] User authorized development/production PR promotion on 2026-12-04 following simulator validation; integrated physical acceptance above remains outstanding.

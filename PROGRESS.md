# Progress

- [x] Phase 1 — Shared engine
- [x] Phase 2 — Authoritative server
- [x] Phase 3 — Rendering and audio
- [x] Phase 4 — Controls and game UI
- [x] Phase 5 — Tests and production smoke test
- [x] Phase 6 — Deployment readiness

## Current Next Action

Check the GitHub Actions APK artifact and Railway deployment on the main commit.

## Phase 1

Created workspace manifests, TypeScript configuration, and shared physics and rules modules. Typecheck passed.

## Phase 2

Created server/index.ts, RoomManager.ts, GameSession.ts, and shared/protocol/SocketEvents.ts. Typecheck passed.

## Phase 3

Created TableMesh, BallMesh, CueStickMesh, CameraController, SceneManager, and SoundEngine. Typecheck passed.

## Phase 4

Created CueController, TouchControls, NetworkClient, lobby, HUD, client entrypoint, and responsive stylesheet. Typecheck passed.

## Phase 5

Created physics, rules, and real Socket.IO room tests, Vite chunk configuration, and the production build entry point. Typecheck, all nine tests, production build and WebSocket smoke passed. Chromium verified solo and local mode selection, private invitation, remote shot playback, and reload/reconnect with a mobile-sized guest.

## Phase 6

Created Dockerfile, .dockerignore, render.yaml, and DEPLOYMENT.md. Clean npm install, typecheck, nine tests, dependency audit, and production build passed. Built the Docker image using the Cloud CA and exercised /healthz, all built assets, the Socket.IO handshake, and room creation on both Node.js and Docker. Chromium also verified manual stroke, table controls, and WebGL recovery. GitHub CLI is authenticated. No Node.js hosting provider session is available, so public deployment is pending.

## Clean-room follow-up

- [x] Reference intake and capability comparison
- [x] Shared rules and authoritative match flow
- [x] Landscape controls and presentation
- [x] Verification and signed Android debug build

The supplied ZIP exceeds the workspace attachment transfer limit of 32 MiB and is absent from the local attachment directory. Archive contents, manifest, and internal metadata could not be inspected. The previously supplied screenshot identifies a six-ball match, a three-game label, a low camera, a tray, two vertical controls, a table toggle, a direction pad, elevation, and English. It does not establish sensitivity values or exact match rules. The written request provides the remaining functional requirements. No APK contents were extracted.

The current game already has a landscape canvas, a procedural hall, a low cue camera, shot follow and free orbit, touch stroke, a spin pad, an elevation arc, and private-room play. It only racks 15 object balls, ends after one game, allows unrestricted ball in hand after all fouls, and does not record pocket identity. The follow-up will implement original 6-ball and 9-ball rotation rules, race scoring, a break-scratch placement option, an 8-ball pocket call, a distinct orthographic overhead view, and WebView rendering checks.

Next action: implement and test shared racks, shot adjudication, and server-authoritative races.

Shared rules checkpoint: implemented rotation racks, pocket tracking, called-eight adjudication, a head-string restriction, and authoritative race state. Typecheck and 18 tests passed, including room creation, shot authority, and reconnect in both rotation formats.

Next action: wire the new settings, race display, called-pocket selection, and cameras into the landscape client.

Landscape checkpoint: added match controls and a rotation target indicator, a six-pocket picker, race HUD, orthographic and perspective overhead views, the head-string marker, and an English safe-zone ring. Retained the fullscreen cue, stroke, and room layout. Added chrome pocket trim, original velocity-scaled audio, and explicit Android/WebGL acceleration settings. Typecheck, 19 tests, and production build passed.

Next action: smoke-test the built app, verify Android assembly, and check the GitHub and Railway releases.

Verification checkpoint: typecheck, 20 Vitest tests, and production build passed. Real Socket.IO tests verified both rotation formats, reconnect state, called-pocket announcements, and new rack synchronization. Chromium exercised the full landscape canvas, both overhead views, local and solo game selection, an online 6-ball stroke, and WebGL context recovery. The built service accepts the Capacitor polling origin. Gradle assembled the debug APK, its signature verified, and the packaged manifest contains sensor landscape, hardware acceleration, and Internet permission. The Cloud proxy denied direct access to the Railway hostname. GitHub reports the independent deploy status and hosts the downloadable APK artifact.

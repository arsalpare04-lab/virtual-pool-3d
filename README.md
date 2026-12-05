# Virtual Pool 3D

Play 8-ball in a procedural Three.js pool hall. Start in solo practice, switch to local pass-and-play, or create a private online room and share its invite link.

## Run locally

Use Node.js 24. Install dependencies with `npm ci` and run `npm run dev` to start the client and Socket.IO server on port 3000. Use `npm run typecheck`, `npm test`, and `npm run build` to validate changes.

## Controls

- Drag the table horizontally to aim, or tap the felt to aim at a point. Use the fine-aim slider, scroll wheel, or Shift while dragging for smaller adjustments.
- Pull down and push up on the stroke control. On desktop, a right-button drag down and back up on the table also works. The Shoot button or Space with the table focused fires at the current power.
- Drag the red dot on the cue ball for English, and use the elevation slider for jump and swerve shots.
- In Free Orbit, drag with touch or the right mouse button to reposition the camera. Switch to Shot Follow to automatically track the action.
- When awarded ball in hand, tap an open point on the felt before shooting.

Online shots and rule decisions run on the server. Private rooms use six-character invites and reserve a disconnected player’s seat for 30 seconds. The rules implement open-table assignments, fouls, ball in hand, and 8-ball wins and losses. An 8 pocketed on the break is spotted.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the production service, Docker, and hosting.

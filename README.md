# Virtual Pool 3D

Play 6-ball, 8-ball, or 9-ball in a procedural Three.js pool hall. Open the menu to choose a format for solo practice, local pass-and-play, or a private online room. Competitive matches support races to 1, 3, or 5 racks with alternating breaks.

## Run locally

Use Node.js 24. Install dependencies with `npm ci` and run `npm run dev` to start the client and Socket.IO server on port 3000. Use `npm run typecheck`, `npm test`, and `npm run build` to validate changes.

## Controls

- Drag the table horizontally to aim, or tap the felt to aim at a point. Use the fine-aim slider, scroll wheel, or Shift while dragging for smaller adjustments.
- Pull down and push up on the stroke control. On desktop, a right-button drag down and back up on the table also works. The Shoot button or Space with the table focused fires at the current power.
- Drag the red dot on the cue ball for English, and use the elevation arc for jump and swerve shots.
- In Free Orbit, drag with touch or the right mouse button to reposition the camera. Switch to Shot Follow to automatically track the action.
- When awarded ball in hand, tap the felt or move the placement marker with the direction pad and confirm with its center button. During aiming, left and right refine the angle and up and down set shot power.

## House rules

- A break must pocket an object ball or send four different object balls to a cushion after contact. A foul gives the opponent ball in hand. The match setup can restrict break scratches to the area behind the head string.
- In 6-ball and 9-ball, hit the lowest ball first. A legal combination can win the rack. The game ball is spotted when pocketed on the break or on a foul.
- In 8-ball, the table stays open through the break. After you clear your group, call the 8-ball pocket using the six-pocket picker. A foul, an early 8, or a shot into a different pocket loses the rack. An 8 pocketed during the break is spotted.
- In solo practice, choose a rack and shoot freely. The tray shows remaining balls, and a scratch gives unrestricted ball in hand.

Online shots and scoring run on the server. Private rooms use six-character invites and reserve a disconnected player’s seat for 30 seconds.

The Android app opens in immersive landscape. See [DEPLOYMENT.md](DEPLOYMENT.md) for APK downloads, Android builds, and server hosting.

# Deploy Virtual Pool 3D

The app uses one Node.js service for the Vite build, the Socket.IO endpoint, and `/healthz`. Use a single instance because matches and reconnect tokens live in process memory. A restart or redeploy clears existing rooms.

## Render Blueprint

1. Commit and push the project files, including `render.yaml`, to a GitHub branch on a repository you control.
2. Open [New Blueprint](https://dashboard.render.com/select-repo?type=blueprint), connect the repository, and select the branch.
3. Deploy the Blueprint and open the service URL after the health check passes. Create a private room and send a friend the link from **Copy invite link**.

The Blueprint selects Render’s free web service plan. An idle service can take time to wake up.

## Railway CLI

From the project root, with Railway CLI installed and authenticated, run the following command for a new project. Railway can build from the included Dockerfile.

```sh
railway init && railway up --detach && railway domain
```

Use the domain printed by the CLI. For an existing linked service, use `railway up` to update it.

## Local production

Use Node.js 24 and npm.

```sh
npm ci && npm test && npm run build && npm start
```

The service defaults to port 3000. Set `PORT` to override it.

With Docker installed, run:

```sh
docker build -t virtual-pool-3d . && docker run --rm -p 3000:3000 virtual-pool-3d
```

The Dockerfile does not use a build secret mount, for Railway compatibility. If the build machine uses a custom certificate authority for HTTPS package downloads, provide it another way, for example by setting `NODE_EXTRA_CA_CERTS`.

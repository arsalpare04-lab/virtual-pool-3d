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

## Android APK

GitHub Actions builds the Android debug APK on pushes to `main`. Open [Build Android APK](https://github.com/arsalpare04-lab/virtual-pool-3d/actions/workflows/build-apk.yml), choose a successful run, and download the `virtual-pool-3d-debug` artifact. Extract `app-debug.apk` and install it on an Android device.

To assemble locally, install Java 17, Android SDK Platform 34, and Android Build Tools 34.0.0. Set `JAVA_HOME` and `ANDROID_HOME`, then run from the repository root:

```sh
npm ci
VITE_SERVER_URL=https://virtual-pool-3d-production.up.railway.app/ npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug)
```

Gradle writes `android/app/build/outputs/apk/debug/app-debug.apk`. Install with Android's package installer or run `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` on a connected test device.

The app uses the configured `VITE_SERVER_URL` for online play and invite links. Android defaults to the Railway service above, and web defaults to the current site. Deploy the matching server version to enable Socket.IO requests from the Android WebView. Solo practice and local 1v1 run on the device.

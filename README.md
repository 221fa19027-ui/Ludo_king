# Ludo Club

A React and Socket.IO multiplayer Ludo application backed by MongoDB. The project contains a Vite client and an Express server.

## Setup

Install Node.js 20.19 or newer and npm. From the project root run

```sh
npm install
```

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your MongoDB connection string. A local environment file was created for this workspace. Keep it out of version control.

```sh
npm run dev
```

Open http://localhost:5173. Vite proxies API and Socket.IO requests to port 3001. Set `PORT` in the server environment to change the server port and update the Vite proxy to match.

## Playing

Create a game and share the six-character code or invitation link. Other players can open the link or use Join game. Each browser creates its own guest player. The host starts once two to four players are connected. Select a highlighted token after rolling. Chat is available in the lobby and during play.

For local multiplayer testing, use separate browser profiles or private windows with separate storage. Tabs in the same browser profile share the guest identity.

## Rules

Each player has four tokens. A six enters a token and grants another roll. Unsafe squares allow captures. Safe squares protect tokens. Home requires an exact roll. Captures and reaching home grant another roll. The first player to finish all four tokens wins. In three- and four-player games, play continues until the remaining places are decided. A single legal move, or multiple legal tokens on the same square, is played automatically. Turns expire after 30 seconds. Leaving a game forfeits the player’s place. A disconnected player has two minutes to reconnect before forfeiting. Remaining players continue until places are decided. If all remaining players disconnect, the match ends without a new winner.

Rematches require acceptance from every remaining connected player. Rankings award 10 points per win. Other positions in the results are ordered by total token progress.

## Architecture

The server generates rolls and applies moves using `server/game/engine.js`. Room documents contain the current game state and are saved after actions. The server serializes actions in one process and reloads room documents for each action. This deployment supports one server process. Multiple processes require a shared concurrency mechanism and a Socket.IO adapter.

Completed games are stored separately in the game history collection. Profile statistics and rankings are calculated from completed records. Chat messages are stored per room. Room documents survive a server restart. Players can rejoin by room code using their saved guest identity. The server allows a two-minute restart grace period.

Guest identity is stored in browser storage. Clearing storage or switching devices creates a different guest. The current guest identity and profile endpoints do not provide a secure authenticated session. This is a development implementation and is not ready for public production deployment.

## Testing

```sh
npm test
npm run build
```

The engine tests cover board geometry, entering the board, exact finishes and illegal moves. For an end-to-end check, open two to four independent browser profiles, create and join a room, start a match, exchange chat messages, refresh a player window, and verify the game continues. Complete a match and accept a rematch in every window.

## Deployment

Deploy the GitHub repository to Render to run the React client, Express API and Socket.IO server together. GitHub Pages hosts static files only.

1. Push the project to your GitHub repository.
2. In the [Render Dashboard](https://dashboard.render.com/), choose **New → Web Service** and connect the repository.
3. Select the `main` branch and Node runtime.
4. Set the build command to `npm install && npm run build` and the start command to `npm start`.
5. Add `MONGODB_URI` under Environment Variables using your MongoDB connection string.
6. Select **Deploy Web Service** and open the generated Render URL.

Alternatively, create a Render Blueprint using the included `render.yaml`. Keep your local `.env` file out of GitHub.

See the [Render Node deployment guide](https://render.com/docs/deploy-node-express-app). The current app is intended for development and is not ready for public production deployment.

## Design skills

Project-local copies of UI/UX Pro Max and Impeccable are in `.claude/skills/`. Both skills were also installed in the user's Codex skills directory and will be available on the next turn. Their design guidance informed the layout, typography, color system and responsive controls. Codex installations may need the skills copied into the user's Codex skills directory to make them available in subsequent sessions.

## API

See [API.md](API.md) for REST and real-time events.

An automated multiplayer smoke test is available in `server/tests/multiplayer.mjs`. Run it only against a separately started server using a disposable database. Set `TEST_URL` to that server's origin and run `node server/tests/multiplayer.mjs` from the project root. It creates test guests and rooms, checks chat and reconnection, and exercises two- and four-player starts.

## AI practice

Choose **Play vs AI** on the dashboard for a local practice match against one to three server-controlled opponents. Practice results are excluded from competitive rankings. Normal multiplayer dice and rules remain unchanged.

The bot uses a 60–6–4 sigmoid network and the trained weights from [Genetic ANN Ludo player](https://github.com/MathiasThor/Genetic_ANN_Ludo_player). Its feature encoding retains projections for the reference game's star jumps, while actual moves follow this app's classic rules. The reference repository does not specify a license; obtain permission before redistributing its weights.

To train a new model locally, run:

```sh
npm run train:ai -- --generations 3 --population 8 --games 4
```

The trainer saves a uniquely named JSON model in `server/ai`. Set `LUDO_AI_MODEL` to its path before starting the server to use it. Training uses simulated games and does not change live dice rolls.

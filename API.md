# API reference

## REST

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/guest/login | Create a guest with username and avatar, or restore by guestId |
| GET | /api/players/:id | Read a profile and completed-game statistics |
| PUT | /api/players/:id | Update username and avatar |
| GET | /api/players/:id/history | Read the latest 50 game records |
| GET | /api/leaderboard | Global rankings, or use ?period=week |
| GET | /api/games/:id | Read a completed game record |
| GET | /api/health | Check server availability |

Avatars are fox, owl, panda, tiger, rabbit, bear, cat and frog. Player names contain 2–20 characters.

## Socket.IO

Client events use an acknowledgement with `ok`, `data` or `error`.

| Event | Payload |
| --- | --- |
| guest:attach | { id } |
| room:create | {} |
| room:inspect | { code } |
| room:join | { code } |
| room:leave | {} |
| game:start | {} |
| game:rollDice | {} |
| game:moveToken | { token } with a zero-based token index |
| game:rematch | { accept: true or false } |
| chat:message | { message } up to 300 characters |

Server events include `room:update` with the current room and game state, `game:diceResult` with the rolled value, `chat:message` with the saved message, and `club:presence` with the connected guest count. Room updates carry connection status, turn changes, game completion and rematch votes.

# Sandveil

## Run on your computer
    npm install
    npm run build
    npm start
Then open http://localhost:8080.

For development, run `npm start` in one terminal and `npm run dev` in another.

## Deploy with multiplayer (Render)
1. Push this folder to GitHub.
2. In Render: New > Blueprint, pick the repository. `render.yaml` sets everything up.
3. Open the Render address it gives you.

Keep it to one instance: rooms are held in memory and are lost on restart.

## Optional: keep the page on Vercel
Deploy the server on Render as above. In the Vercel project add the environment variable
`VITE_SERVER_URL` = your Render address (for example https://sandveil.onrender.com), then redeploy.
Without it, room modes do not work on Vercel. Solo modes work either way.

## Controls
WASD/arrows move, Shift run, drag to look, E enter/exit/trade, Space jump or brake, F fire.
Touch: joystick and on-screen buttons.

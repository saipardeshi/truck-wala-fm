import { hostname } from 'node:os'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Names other devices on the same Wi-Fi can use to open the app, e.g.
// http://my-pc.local:4173. YouTube refuses to play embedded videos on a page
// opened by IP address (192.168.x.x, even 127.0.0.1), so phones need a name.
const lanHosts = ['.local', hostname().toLowerCase()]

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { allowedHosts: lanHosts },
  preview: { allowedHosts: lanHosts },
})

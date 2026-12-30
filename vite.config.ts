import { networkInterfaces } from 'node:os'
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

// In dev the TV page is open on localhost, which phones can't reach, so the
// QR code has to point at this computer's address on the local network.
const lanIp = Object.values(networkInterfaces())
  .flat()
  .find((a) => a && a.family === 'IPv4' && !a.internal)?.address

export default defineConfig(({ command }) => ({
  plugins: [cloudflare()],
  server: { host: true },
  define: { __LAN_IP__: JSON.stringify(command === 'serve' ? (lanIp ?? '') : '') },
  environments: {
    client: { build: { rollupOptions: { input: { tv: 'index.html', play: 'play.html', snap: 'snap.html' } } } },
  },
}))

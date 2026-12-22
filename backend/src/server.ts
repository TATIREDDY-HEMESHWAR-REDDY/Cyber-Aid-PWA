import 'dotenv/config'

for (const name of ['JWT_SECRET', 'PII_SECRET', 'DATABASE_URL']) {
  if (!process.env[name]) {
    console.error(`${name} is not set. Copy .env.sample to .env and fill it in.`)
    process.exit(1)
  }
}

const { app } = await import('./app.js')
const { startStatusSimulator } = await import('./statusSimulator.js')

const PORT = Number(process.env.PORT || 4000)
app.listen(PORT, () => console.log(`CyberAid API on http://localhost:${PORT}`))
if (process.env.DEMO_STATUS_SIM === 'true') startStatusSimulator()

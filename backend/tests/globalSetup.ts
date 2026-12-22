import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'

// Fresh SQLite database for every test run, built from the Prisma schema.
export default function setup() {
  const env = { ...process.env, DATABASE_URL: 'file:./test.db' }
  execSync('npx prisma db push --force-reset --skip-generate', { env, stdio: 'ignore' })
  return () => {
    rmSync('prisma/test.db', { force: true })
    rmSync('prisma/test.db-journal', { force: true })
  }
}

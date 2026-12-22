import { createApp } from './app.ts'

const { app, config } = createApp()

app.listen(config.port, config.host, () => {
  console.log(`[PadalaPlan] Server listening at http://${config.host}:${config.port} (DB: ${config.dbPath})`)
})

import { createServerApp } from "./app.ts";
import { createDbAdapter, seedBanksAndCurated } from "./db.ts";

const PORT = Number(process.env.PORT || 3001);

async function start(): Promise<void> {
  const db = await createDbAdapter();
  await seedBanksAndCurated(db);
  const server = createServerApp(db);

  server.listen(PORT, () => {
    console.log(`Server Latihan Olimpiade MTK berjalan di http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error("Gagal menjalankan server:", err);
  process.exit(1);
});

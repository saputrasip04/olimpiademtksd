import { createDbAdapter, seedBanksAndCurated } from "./db.ts";

async function runSeed(): Promise<void> {
  const db = await createDbAdapter();
  await seedBanksAndCurated(db);
  await db.close();
  console.log("Seed 20 bank soal dan soal kurasi manual selesai.");
}

runSeed().catch(err => {
  console.error("Gagal melakukan seed:", err);
  process.exit(1);
});

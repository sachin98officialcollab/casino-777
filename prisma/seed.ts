import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import pg from "pg";

const connectionString =
  process.env.DATABASE_URL5 || process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Missing DATABASE_URL5 or DATABASE_URL environment variable");
}

const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const demoEmail = "demo@casino777.local";
  const passwordHash = await bcrypt.hash("Casino777!Demo", 10);

  await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      passwordHash,
      coinBalance: BigInt(5000),
    },
  });

  const packages = [
    {
      sku: "COINS_1000",
      name: "Starter Pack",
      coins: BigInt(1000),
      priceInr: 99,
      isActive: true,
    },
    {
      sku: "COINS_5500",
      name: "High Roller Pack",
      coins: BigInt(5500),
      priceInr: 399,
      isActive: true,
    },
    {
      sku: "COINS_15000",
      name: "VIP 777 Vault",
      coins: BigInt(15000),
      priceInr: 999,
      isActive: true,
    },
  ];

  for (const pkg of packages) {
    await prisma.coinPackage.upsert({
      where: { sku: pkg.sku },
      update: {
        name: pkg.name,
        coins: pkg.coins,
        priceInr: pkg.priceInr,
        isActive: pkg.isActive,
      },
      create: pkg,
    });
  }
}

main()
  .then(async () => {
    await pool.end();
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await pool.end();
    await prisma.$disconnect();
    process.exit(1);
  });

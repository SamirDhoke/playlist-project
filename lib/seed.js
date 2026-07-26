const fs = require("fs");
const path = require("path");

const SEED_FILE = path.join(__dirname, "..", "songs.json");

async function seedSongsFromFile(prisma) {
  if (!fs.existsSync(SEED_FILE)) return;

  const raw = fs.readFileSync(SEED_FILE, "utf-8");
  let entries;
  try {
    entries = JSON.parse(raw);
  } catch (err) {
    console.error(`Could not parse ${SEED_FILE}:`, err.message);
    return;
  }

  if (!Array.isArray(entries)) return;

  for (const entry of entries) {
    const { username, title, artist, link, description } = entry || {};
    if (!username || !title || !artist || !link) {
      console.warn("Skipping invalid seed entry:", entry);
      continue;
    }

    const user = await prisma.user.upsert({
      where: { username },
      update: {},
      create: { username },
    });

    const existing = await prisma.song.findFirst({
      where: { userId: user.id, title, artist },
    });

    if (existing) continue;

    await prisma.song.create({
      data: {
        title,
        artist,
        link,
        description: description || null,
        userId: user.id,
      },
    });

    console.log(`Seeded song "${title}" by ${artist} for user "${username}".`);
  }
}

module.exports = seedSongsFromFile;

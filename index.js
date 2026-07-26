require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const prisma = require("./lib/prisma");
const seedSongsFromFile = require("./lib/seed");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function isBlank(value) {
  return typeof value !== "string" || value.trim().length === 0;
}

// Create (or fetch, if it already exists) a user by username.
app.post("/api/users", async (req, res) => {
  const { username } = req.body;

  if (isBlank(username)) {
    return res.status(400).json({ error: "Username is required." });
  }

  const trimmed = username.trim();

  const user = await prisma.user.upsert({
    where: { username: trimmed },
    update: {},
    create: { username: trimmed },
  });

  res.json(user);
});

// List all users and their playlists, newest user first.
app.get("/api/users", async (req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: { songs: { orderBy: { createdAt: "asc" } } },
  });

  res.json(users);
});

// Fetch a user and their playlist (songs).
app.get("/api/users/:username", async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { username: req.params.username },
    include: { songs: { orderBy: { createdAt: "asc" } } },
  });

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  res.json(user);
});

// Add a song to a user's playlist.
app.post("/api/users/:username/songs", async (req, res) => {
  const { title, artist, link, description } = req.body;

  if (isBlank(title) || isBlank(artist) || isBlank(link)) {
    return res
      .status(400)
      .json({ error: "Song title, artist, and link are required." });
  }

  const user = await prisma.user.findUnique({
    where: { username: req.params.username },
  });

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const song = await prisma.song.create({
    data: {
      title: title.trim(),
      artist: artist.trim(),
      link: link.trim(),
      description: isBlank(description) ? null : description.trim(),
      userId: user.id,
    },
  });

  res.status(201).json(song);
});

// Remove a song from a playlist.
app.delete("/api/songs/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "Invalid song id." });
  }

  await prisma.song.delete({ where: { id } }).catch(() => null);

  res.status(204).end();
});

// Fallback error handler for anything thrown/rejected in the routes above.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

seedSongsFromFile(prisma)
  .catch((err) => console.error("Failed to seed songs.json:", err))
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`Playlist app listening on http://localhost:${PORT}`);
    });
  });

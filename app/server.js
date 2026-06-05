const express = require("express");
const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Identitas instance (untuk membuktikan load balancing bekerja)
const INSTANCE = process.env.INSTANCE_NAME || "web-unknown";

// Koneksi ke database PostgreSQL (host = nama service di docker network)
const pool = new Pool({
  host: process.env.DB_HOST || "db",
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || "appuser",
  password: process.env.DB_PASSWORD || "apppassword",
  database: process.env.DB_NAME || "appdb",
});

// Buat tabel users jika belum ada (dengan retry agar menunggu DB siap)
async function initDb(retries = 10) {
  while (retries > 0) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(50) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL
        );
      `);
      // Tabel untuk menyimpan session (dipakai bersama oleh semua instance web)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS "session" (
          "sid" varchar NOT NULL COLLATE "default",
          "sess" json NOT NULL,
          "expire" timestamp(6) NOT NULL,
          CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
        );
      `);
      console.log(`[${INSTANCE}] Database siap.`);
      return;
    } catch (err) {
      retries--;
      console.log(`[${INSTANCE}] Menunggu database... sisa percobaan ${retries}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  console.error(`[${INSTANCE}] Gagal koneksi database.`);
}
initDb();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    store: new pgSession({
      pool: pool,              // pakai pool koneksi yang sama
      tableName: "session",    // tabel session bersama di PostgreSQL
    }),
    secret: "afl2-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 }, // 1 jam
  })
);

// Halaman utama -> arahkan ke login
app.get("/", (req, res) => res.redirect("/login"));

// REGISTER
app.get("/register", (req, res) => {
  res.render("register", { error: null, instance: INSTANCE });
});

app.post("/register", async (req, res) => {
  const { username, password, confirm_password } = req.body;
  if (!username || !password || !confirm_password) {
    return res.render("register", { error: "Semua field wajib diisi.", instance: INSTANCE });
  }
  if (password !== confirm_password) {
    return res.render("register", { error: "Password dan konfirmasi tidak sama.", instance: INSTANCE });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    await pool.query("INSERT INTO users (username, password) VALUES ($1, $2)", [username, hash]);
    res.redirect("/login");
  } catch (err) {
    if (err.code === "23505") {
      return res.render("register", { error: "Username sudah terpakai.", instance: INSTANCE });
    }
    res.render("register", { error: "Terjadi kesalahan: " + err.message, instance: INSTANCE });
  }
});

// LOGIN
app.get("/login", (req, res) => {
  res.render("login", { error: null, instance: INSTANCE });
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
    if (result.rows.length === 0) {
      return res.render("login", { error: "Username tidak ditemukan.", instance: INSTANCE });
    }
    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.render("login", { error: "Password salah.", instance: INSTANCE });
    }
    req.session.username = user.username;
    res.redirect("/dashboard");
  } catch (err) {
    res.render("login", { error: "Terjadi kesalahan: " + err.message, instance: INSTANCE });
  }
});

// DASHBOARD
app.get("/dashboard", (req, res) => {
  if (!req.session.username) return res.redirect("/login");
  res.render("dashboard", { username: req.session.username, instance: INSTANCE });
});

// LOGOUT
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

app.listen(PORT, () => console.log(`[${INSTANCE}] Server berjalan di port ${PORT}`));

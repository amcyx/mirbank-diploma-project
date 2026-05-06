const express = require("express");
const path = require("path");
const db = require("./db/db");

const app = express();
const PORT = 3000;

// 👉 Папка с HTML (на уровень выше server)
const FRONTEND_DIR = path.join(__dirname, "..");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 👉 Раздача статических файлов (CSS, JS, HTML)
app.use(express.static(FRONTEND_DIR));

/* ---------------------------------
   HTML СТРАНИЦЫ
--------------------------------- */
app.get("/", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "login.html"));
});

app.get("/login.html", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "login.html"));
});

app.get("/index.html", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "index.html"));
});

app.get("/clients.html", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "clients.html"));
});

app.get("/applications.html", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "applications.html"));
});

app.get("/application-details.html", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "application-details.html"));
});

/* ---------------------------------
   АВТОРИЗАЦИЯ
--------------------------------- */
app.post("/api/login", async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(400).json({ message: "Введите логин и пароль" });
    }

    const result = await db.query(
      `SELECT id, login, role FROM users WHERE login = $1 AND password = $2`,
      [login, password],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: "Неверный логин или пароль" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка входа:", error);
    res.status(500).json({ message: "Ошибка сервера" });
  }
});

/* ---------------------------------
   КЛИЕНТЫ
--------------------------------- */
app.get("/api/clients", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT id, name, type, email, status, created_at
      FROM clients
      ORDER BY id ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка загрузки клиентов:", error);
    res.status(500).json({ message: "Ошибка сервера при загрузке клиентов" });
  }
});

/* ---------------------------------
   ЗАЯВКИ
--------------------------------- */
app.get("/api/applications", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        a.id,
        a.client_id,
        c.name AS client_name,
        c.email,
        c.type AS client_type,
        a.service_type,
        a.amount,
        a.status,
        a.created_at
      FROM applications a
      LEFT JOIN clients c ON a.client_id = c.id
      ORDER BY a.id ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка загрузки заявок:", error);
    res.status(500).json({ message: "Ошибка сервера при загрузке заявок" });
  }
});

/* ---------------------------------
   ОДНА ЗАЯВКА ПО ID
--------------------------------- */
app.get("/api/applications/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `
      SELECT 
        a.id,
        a.client_id,
        c.name AS client_name,
        c.email,
        c.type AS client_type,
        a.service_type,
        a.amount,
        a.status,
        a.created_at
      FROM applications a
      LEFT JOIN clients c ON a.client_id = c.id
      WHERE a.id = $1
      `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Заявка не найдена" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка загрузки заявки:", error);
    res.status(500).json({ message: "Ошибка сервера при загрузке заявки" });
  }
});

/* ---------------------------------
   ЗАПУСК СЕРВЕРА
--------------------------------- */
app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});
app.patch("/api/applications/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ message: "Не передан статус" });
    }

    const allowedStatuses = ["pending", "approved", "rejected"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Недопустимый статус" });
    }

    const result = await db.query(
      `
      UPDATE applications
      SET status = $1
      WHERE id = $2
      RETURNING *
      `,
      [status, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Заявка не найдена" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка обновления статуса заявки:", error);
    res.status(500).json({ message: "Ошибка сервера при обновлении статуса" });
  }
});

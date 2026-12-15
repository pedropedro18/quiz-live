import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import crypto from "crypto";
import { Server } from "socket.io";
import { sampleQuiz } from "./quiz.js";
import { db } from "./db.js";

const app = express();
app.use(cors());
app.use(express.json());
app.get("/", (_req, res) => res.send("Servidor do quiz está a funcionar."));

/* ---------------- Horário: todos os dias às 18:00 (Angola) ---------------- */

const SESSAO = {
  hora: 18,
  minuto: 0,
  abreAntesMin: 5, // a sala abre às 17:55
  duracaoMin: 60, // e fecha às 19:00
};

function agoraLuanda() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Luanda" }));
}

function salaAberta() {
  // Para testes: ABRIR_SEMPRE=1 desliga a restrição horária.
  if (process.env.ABRIR_SEMPRE === "1") return true;
  const n = agoraLuanda();
  const min = n.getHours() * 60 + n.getMinutes();
  const inicio = SESSAO.hora * 60 + SESSAO.minuto;
  return min >= inicio - SESSAO.abreAntesMin && min <= inicio + SESSAO.duracaoMin;
}

/* ---------------- Admin: criar, listar e apagar chaves ---------------- */

const admin = (req, res, next) =>
  process.env.ADMIN_PASS && req.headers["x-admin"] === process.env.ADMIN_PASS
    ? next()
    : res.sendStatus(401);

// body { nome, role: "aluno" | "professor" }
app.post("/admin/chaves", admin, async (req, res) => {
  try {
    const nome = String(req.body?.nome || "").trim().slice(0, 20);
    const role = req.body?.role === "professor" ? "professor" : "aluno";
    if (!nome) return res.status(400).json({ erro: "Falta o nome" });
    const chave = crypto.randomBytes(4).toString("hex").toUpperCase();
    await db.query("INSERT INTO chaves (chave, nome, role) VALUES ($1,$2,$3)", [
      chave,
      nome,
      role,
    ]);
    res.json({ chave, nome, role });
  } catch (e) {
    console.error(e);
    res.status(500).json({ erro: "Erro ao criar a chave" });
  }
});

app.get("/admin/chaves", admin, async (_req, res) => {
  try {
    const r = await db.query(
      "SELECT chave, nome, role, criada FROM chaves ORDER BY criada DESC"
    );
    res.json(r.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ erro: "Erro ao listar as chaves" });
  }
});

app.delete("/admin/chaves/:chave", admin, async (req, res) => {
  try {
    await db.query("DELETE FROM chaves WHERE chave=$1", [
      String(req.params.chave).toUpperCase(),
    ]);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ erro: "Erro ao apagar a chave" });
  }
});

/* ---------------- Servidor e salas ---------------- */

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_ORIGIN || "*" },
});

// code -> { code, hostId, quiz, players: Map(socketId -> player), index, state, timer, startedAt, durationMs }
const rooms = new Map();

function makeCode() {
  let code;
  do {
    code = String(Math.floor(100000 + Math.random() * 900000));
  } while (rooms.has(code));
  return code;
}

function ranking(room) {
  return [...room.players.entries()]
    .map(([id, p]) => ({ id, name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score);
}

function top(room, n) {
  return ranking(room)
    .slice(0, n)
    .map(({ name, score }) => ({ name, score }));
}

function playerNames(room) {
  return [...room.players.values()].map((p) => p.name);
}

function sendRoster(room) {
  const players = [...room.players.values()]
    .map((p) => ({ name: p.name, score: p.score, answered: Boolean(p.answer) }))
    .sort((a, b) => b.score - a.score);
  io.to(room.hostId).emit("roster", { state: room.state, players });
}

function startQuestion(room) {
  const q = room.quiz.questions[room.index];
  room.durationMs = (q.time ?? 20) * 1000;
  room.startedAt = Date.now();
  room.state = "question";
  for (const p of room.players.values()) p.answer = null;

  // A resposta correta nunca é enviada nesta mensagem.
  io.to(room.code).emit("question", {
    index: room.index,
    total: room.quiz.questions.length,
    text: q.text,
    options: q.options,
    durationMs: room.durationMs,
  });

  clearTimeout(room.timer);
  room.timer = setTimeout(() => endQuestion(room), room.durationMs + 300);
}

function endQuestion(room) {
  if (room.state !== "question") return;
  clearTimeout(room.timer);
  room.state = "results";

  const q = room.quiz.questions[room.index];
  const counts = q.options.map(() => 0);

  // Pontuação calculada no servidor: 500 a 1000 pontos, mais rápido = mais pontos.
  for (const p of room.players.values()) {
    p.last = 0;
    if (p.answer) {
      counts[p.answer.choice] += 1;
      if (p.answer.choice === q.correct) {
        const ratio = Math.min(1, p.answer.elapsed / room.durationMs);
        p.last = Math.round(1000 * (1 - ratio / 2));
        p.score += p.last;
      }
    }
  }

  io.to(room.hostId).emit("results", {
    correct: q.correct,
    counts,
    top: top(room, 5),
  });

  const sorted = ranking(room);
  for (const [id, p] of room.players.entries()) {
    io.to(id).emit("you", {
      answered: Boolean(p.answer),
      correct: p.answer ? p.answer.choice === q.correct : false,
      correctIndex: q.correct,
      points: p.last,
      score: p.score,
      rank: sorted.findIndex((r) => r.id === id) + 1,
      total: sorted.length,
    });
  }
}

function finish(room) {
  room.state = "ended";
  const sorted = ranking(room);
  const payload = { podium: top(room, 3), top: top(room, 10) };

  io.to(room.hostId).emit("final", { ...payload, you: null });
  for (const [id, p] of room.players.entries()) {
    io.to(id).emit("final", {
      ...payload,
      you: {
        rank: sorted.findIndex((r) => r.id === id) + 1,
        score: p.score,
        total: sorted.length,
      },
    });
  }
}

function closeRoom(room) {
  clearTimeout(room.timer);
  io.to(room.code).emit("room:closed");
  rooms.delete(room.code);
}

io.on("connection", (socket) => {
  // ---- Professor: entra com a chave de professor criada pelo admin ----
  // (a PROF_PASS antiga continua a funcionar como reserva)
  socket.on("host:create", async (data, ack) => {
    const senha = String(data?.pass ?? "").trim();

    let ok = false;
    try {
      const r = await db.query(
        "SELECT 1 FROM chaves WHERE chave=$1 AND role='professor'",
        [senha.toUpperCase()]
      );
      ok = r.rows.length > 0;
    } catch (e) {
      console.error(e);
    }
    if (!ok && process.env.PROF_PASS && senha === process.env.PROF_PASS) ok = true;
    if (!ok) return ack?.({ error: "Chave de professor inválida." });

    const code = makeCode();
    const room = {
      code,
      hostId: socket.id,
      quiz: sampleQuiz,
      players: new Map(),
      index: 0,
      state: "lobby",
      timer: null,
      startedAt: 0,
      durationMs: 0,
    };
    rooms.set(code, room);
    socket.data.hostOf = code;
    socket.join(code);
    ack?.({ code });
  });

  const hostRoom = () => {
    const room = rooms.get(socket.data.hostOf);
    return room && room.hostId === socket.id ? room : null;
  };

  socket.on("host:start", () => {
    const room = hostRoom();
    if (!room || room.state !== "lobby" || room.players.size === 0) return;
    room.index = 0;
    startQuestion(room);
  });

  socket.on("host:skip", () => {
    const room = hostRoom();
    if (room) endQuestion(room);
  });

  socket.on("host:next", () => {
    const room = hostRoom();
    if (!room || room.state !== "results") return;
    if (room.index + 1 < room.quiz.questions.length) {
      room.index += 1;
      startQuestion(room);
    } else {
      finish(room);
    }
  });

  // ---- Alunos ----
  socket.on("player:join", async ({ code, key } = {}, ack) => {
    try {
      if (!salaAberta()) {
        return ack?.({ ok: false, error: "Sala fechada. Abre todos os dias às 17:55 (hora de Angola)." });
      }

      const room = rooms.get(String(code || "").trim());
      if (!room) return ack?.({ ok: false, error: "Código inválido. Confirma o número no ecrã do professor." });

      const r = await db.query("SELECT nome, role FROM chaves WHERE chave=$1", [
        String(key || "").trim().toUpperCase(),
      ]);
      if (!r.rows.length) return ack?.({ ok: false, error: "Chave inválida." });
      if (r.rows[0].role === "professor") {
        return ack?.({ ok: false, error: "Esta chave é de professor. Usa o botão «Sou o professor»." });
      }

      if (room.state !== "lobby") return ack?.({ ok: false, error: "A competição já começou." });

      const clean = r.rows[0].nome;
      if (playerNames(room).some((n) => n.toLowerCase() === clean.toLowerCase())) {
        return ack?.({ ok: false, error: "Esta chave já está a ser usada na sala." });
      }

      room.players.set(socket.id, { name: clean, score: 0, answer: null, last: 0 });
      socket.data.playerOf = room.code;
      socket.join(room.code);
      io.to(room.hostId).emit("players", playerNames(room));
      ack?.({ ok: true, name: clean });
    } catch (e) {
      console.error(e);
      ack?.({ ok: false, error: "Erro no servidor. Tenta outra vez." });
    }
  });

  socket.on("player:answer", ({ choice } = {}) => {
    const room = rooms.get(socket.data.playerOf);
    const player = room?.players.get(socket.id);
    if (!room || !player || room.state !== "question" || player.answer) return;

    const q = room.quiz.questions[room.index];
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return;

    player.answer = { choice, elapsed: Date.now() - room.startedAt };

    const answered = [...room.players.values()].filter((p) => p.answer).length;
    io.to(room.hostId).emit("answered", answered);
    if (answered === room.players.size) endQuestion(room);
  });

  socket.on("disconnect", () => {
    const hosted = rooms.get(socket.data.hostOf);
    if (hosted && hosted.hostId === socket.id) return closeRoom(hosted);

    const room = rooms.get(socket.data.playerOf);
    if (room && room.players.delete(socket.id)) {
      io.to(room.hostId).emit("players", playerNames(room));
      if (room.state === "question") {
        const answered = [...room.players.values()].filter((p) => p.answer).length;
        io.to(room.hostId).emit("answered", answered);
        if (room.players.size > 0 && answered === room.players.size) endQuestion(room);
      }
    }
  });
});

// Atualiza a lista de alunos no ecrã do professor a cada segundo.
setInterval(() => {
  for (const room of rooms.values()) sendRoster(room);
}, 1000);

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Servidor em http://localhost:${PORT}`));
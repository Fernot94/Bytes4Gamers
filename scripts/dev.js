// Starts the database (unless one is already running) and then the site.
const { spawn } = require("child_process");
const { mkdirSync } = require("fs");
const net = require("net");
const path = require("path");

const PORT = 27017;
const root = path.join(__dirname, "..");
let mongo;
let nextBin;
try {
  nextBin = require.resolve("next/dist/bin/next");
} catch {
  console.error("The packages are not installed yet. Run: npm install");
  process.exit(1);
}

const isUp = () =>
  new Promise((resolve) => {
    const socket = net.connect(PORT, "127.0.0.1");
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
  });

async function startDatabase() {
  if (process.env.MONGO_URL || (await isUp())) return;
  const dbpath = path.join(root, ".data", "db");
  mkdirSync(dbpath, { recursive: true });
  mongo = spawn("mongod", ["--dbpath", dbpath, "--bind_ip", "127.0.0.1", "--port", PORT, "--logpath", path.join(root, ".data", "mongod.log")], { stdio: "ignore", detached: true });
  let failed = false;
  mongo.once("error", () => (failed = true));
  mongo.once("exit", () => (failed = true));
  for (let i = 0; i < 60; i++) {
    if (failed) break;
    if (await isUp()) return console.log("Database ready");
    await new Promise((r) => setTimeout(r, 500));
  }
  console.error("Could not start MongoDB. Is it installed? (brew install mongodb/brew/mongodb-community) See .data/mongod.log");
  process.exit(1);
}

startDatabase().then(() => {
  const next = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
  const stop = () => next.kill("SIGTERM");
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  next.on("exit", (code) => {
    if (mongo) mongo.kill("SIGTERM");
    process.exit(code ?? 0);
  });
});

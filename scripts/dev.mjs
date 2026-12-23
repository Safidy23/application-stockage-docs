// Lance le serveur de développement puis ouvre le navigateur automatiquement.
import { spawn } from "node:child_process";

const port = process.env.PORT || "3000";
const url = `http://localhost:${port}`;

const server = spawn("npx", ["next", "dev", "-p", port], { stdio: ["inherit", "pipe", "inherit"], shell: true });

let opened = false;
server.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  if (!opened && /Ready|ready/.test(chunk.toString())) {
    opened = true;
    const [cmd, args] =
      process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
      : process.platform === "darwin" ? ["open", [url]]
      : ["xdg-open", [url]];
    spawn(cmd, args, { stdio: "ignore", detached: true }).unref();
  }
});

server.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => server.kill());

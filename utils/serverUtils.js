const fs = require("fs");
const net = require("net");
const path = require("path");
const { killProcessGroup } = require("./process");

const GRACEFUL_STOP_TIMEOUT_MS = 5000;

function tryBind(port, host) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port, host);
  });
}

async function isPortAvailable(port) {
  return (
    (await tryBind(port, "0.0.0.0")) &&
    (await tryBind(port, "::")) &&
    (await tryBind(port, "127.0.0.1"))
  );
}

async function findAvailablePort(rangeStart, rangeEnd) {
  for (let port = rangeStart; port <= rangeEnd; port++) {
    if (await isPortAvailable(port)) return port;
  }
  throw new Error(`No available ports in range ${rangeStart}-${rangeEnd}`);
}

function resolveBinaryPath(binaryName) {
  const candidates = [];

  // Packaged layout first: extraResources copies resources/**/* to
  // resourcesPath/resources/, which is where the real, spawnable binary
  // lives. Must come before the __dirname-relative guesses below -- those
  // can resolve to a path *inside* app.asar if the resources folder ever
  // gets bundled into the archive too (fs sees it via Electron's asar
  // shim, but child_process.spawn can never execute a file living only
  // inside a packed archive).
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, "resources", "bin", binaryName));
    candidates.push(path.join(process.resourcesPath, "bin", binaryName));
  }

  // kvoice layout: utils/ sits directly under the app root, so resources/bin is
  // one level up. Keep the original two-levels-up path too for harvest safety.
  candidates.push(path.resolve(__dirname, "..", "resources", "bin", binaryName));
  candidates.push(path.resolve(__dirname, "..", "..", "resources", "bin", binaryName));

  for (const candidate of candidates) {
    if (isAsarPath(candidate)) continue;
    if (fs.existsSync(candidate)) {
      try {
        fs.statSync(candidate);
        return candidate;
      } catch {
        // Can't access binary
      }
    }
  }

  return null;
}

// A path pointing inside a packed app.asar (not app.asar.unpacked) can be
// "found" by fs (Electron's transparent asar reader) but can never be
// spawned as a process -- skip such candidates outright.
function isAsarPath(candidate) {
  return /\.asar([\\/]|$)/.test(candidate) && !candidate.includes("app.asar.unpacked");
}

async function gracefulStopProcess(proc) {
  killProcessGroup(proc, "SIGTERM");

  await new Promise((resolve) => {
    const timeout = setTimeout(() => {
      if (proc) killProcessGroup(proc, "SIGKILL");
      resolve();
    }, GRACEFUL_STOP_TIMEOUT_MS);

    if (proc) {
      proc.once("close", () => {
        clearTimeout(timeout);
        resolve();
      });
    } else {
      clearTimeout(timeout);
      resolve();
    }
  });
}

module.exports = {
  findAvailablePort,
  isPortAvailable,
  resolveBinaryPath,
  gracefulStopProcess,
};

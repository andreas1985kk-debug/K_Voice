const fs = require("fs");
const path = require("path");
const { app } = require("electron");

function existingDir(value) {
  if (!value) return null;
  try {
    return fs.existsSync(value) ? value : null;
  } catch {
    return null;
  }
}

function getPortableBaseDir() {
  if (process.env.KVOICE_PORTABLE_DATA_DIR) {
    return path.resolve(process.env.KVOICE_PORTABLE_DATA_DIR);
  }

  const portableExecutableDir = existingDir(process.env.PORTABLE_EXECUTABLE_DIR);
  if (portableExecutableDir) return path.join(portableExecutableDir, "K_Voice_Data");

  if (!app.isPackaged) return null;

  const exeDir = path.dirname(app.getPath("exe"));
  const flagCandidates = [
    path.join(exeDir, "portable.flag"),
    path.join(exeDir, "K_Voice_Portable.flag"),
  ];
  if (flagCandidates.some((candidate) => fs.existsSync(candidate))) {
    return path.join(exeDir, "K_Voice_Data");
  }

  return null;
}

module.exports = { getPortableBaseDir };

const { app } = require("electron");
const os = require("os");
const path = require("path");
const { getPortableBaseDir } = require("./portablePaths");

function getCacheRoot() {
  const portableBaseDir = getPortableBaseDir();
  if (portableBaseDir) {
    return path.join(portableBaseDir, "cache");
  }
  const homeDir = app?.getPath?.("home") || os.homedir();
  return path.join(homeDir, ".cache", "kvoice");
}

function getModelsDirForService(service) {
  return path.join(getCacheRoot(), `${service}-models`);
}

module.exports = { getCacheRoot, getModelsDirForService };

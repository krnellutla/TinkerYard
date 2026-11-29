const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const sharedTallybackSrc = path.resolve(projectRoot, "../Tallyback/src");
const sharedAuthSrc = path.resolve(projectRoot, "../Auth/src");
const rootNodeModules = path.resolve(projectRoot, "../node_modules");

const config = getDefaultConfig(projectRoot);

// Watch only pure shared source folders (never root node_modules or .next)
config.watchFolders = [sharedTallybackSrc, sharedAuthSrc];

// Allow hierarchical lookup inside mobile/node_modules (e.g. expo/node_modules/expo-asset)
// while blocking root ../node_modules so React/Next versions never clash with mobile
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, "node_modules")];
const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];
const escapedRootModules = rootNodeModules.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
config.resolver.blockList = [...existingBlockList, new RegExp(`^${escapedRootModules}(?:[/\\\\].*)?$`)];

config.resolver.extraNodeModules = {
  "@tallyback": sharedTallybackSrc,
  "@signin": sharedAuthSrc,
};

module.exports = config;

const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

// Force every `react` / `react/*` import in the mobile bundle to resolve to mobile's pinned react@19.0.0
// (preventing hoisted react@19.3.x from apps/web from causing a React/RN renderer version crash)
const mobileReactPath = path.resolve(projectRoot, 'node_modules/react');
const upstreamResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolveWith = (target) =>
    upstreamResolveRequest
      ? upstreamResolveRequest(context, target, platform)
      : context.resolveRequest(context, target, platform);

  if (moduleName === 'react' || moduleName.startsWith('react/')) {
    return resolveWith(moduleName.replace(/^react/, mobileReactPath));
  }

  return resolveWith(moduleName);
};

module.exports = config;

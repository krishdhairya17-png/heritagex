const plugins = {};

// Allow the existing compiled stylesheet to keep the app usable when npm has
// not yet been able to download the Tailwind toolchain.
try {
  plugins.tailwindcss = require("tailwindcss");
  plugins.autoprefixer = require("autoprefixer");
} catch {
  // npm install will enable these plugins as soon as the registry is reachable.
}

module.exports = { plugins };

import fs from "node:fs/promises";
import process from "node:process";
import { build, context } from "esbuild";
import esbuildSvelte from "esbuild-svelte";
import svelteConfig from "./svelte.config.mjs";

const OUTPUT_DIRECTORY = "./dist";
const PACKAGE_PATH = "./package.json";
const PLUGIN_ENTRY_PATH = "./src/plugin.ts";
const UI_ENTRY_PATH = "./src/app.ts";
const PLUGIN_OUTPUT_PATH = `${OUTPUT_DIRECTORY}/plugin.js`;
const UI_SCRIPT_PATH = `${OUTPUT_DIRECTORY}/app.js`;
const UI_STYLE_PATH = `${OUTPUT_DIRECTORY}/app.css`;
const UI_HTML_PATH = `${OUTPUT_DIRECTORY}/ui.html`;

const BUILD_TARGET = "es6";
const UI_MAIN_FIELDS = ["svelte", "browser", "module", "main"];
const UI_CONDITIONS = ["svelte", "browser"];

const HTML_TEMPLATE = `<style>{{style}}</style><div id="root" class="root"></div><script>const defoldHandoffUIMode={{defoldHandoffUIMode}};{{script}}</script>`;
const INLINE_SCRIPT_END_PATTERN = /<\/script/gi;
const INLINE_STYLE_END_PATTERN = /<\/style/gi;

/**
 * Escapes closing script tags so the script can be inlined into HTML.
 * @param {string} script
 * @returns {string}
 */
function escapeInlineScript(script) {
  return script.replace(INLINE_SCRIPT_END_PATTERN, "<\\/script");
}

/**
 * Escapes closing style tags so the styles can be inlined into HTML.
 * @param {string} style
 * @returns {string}
 */
function escapeInlineStyle(style) {
  return style.replace(INLINE_STYLE_END_PATTERN, "<\\/style");
}

/**
 * Renders the plugin UI HTML with inlined script and styles.
 * Replacements are functions, so "$" sequences in the bundle are inserted literally.
 * @param {string} script
 * @param {string} style
 * @returns {string}
 */
function renderUIHtml(script, style) {
  const inlineScript = escapeInlineScript(script);
  const inlineStyle = escapeInlineStyle(style);
  const htmlWithStyle = HTML_TEMPLATE.replace("{{style}}", () => inlineStyle);
  return htmlWithStyle.replace("{{script}}", () => inlineScript);
}

/**
 * Creates the value of the PKG constant available to the UI.
 * @param {string} version
 * @returns {string}
 */
function createPackageDefinition(version) {
  const packageInfo = { version };
  return JSON.stringify(packageInfo);
}

/**
 * Creates the build options of the Figma plugin code.
 * @param {boolean} isDevelopment
 * @returns {import("esbuild").BuildOptions}
 */
function createPluginOptions(isDevelopment) {
  return {
    entryPoints: [PLUGIN_ENTRY_PATH],
    outfile: PLUGIN_OUTPUT_PATH,
    target: BUILD_TARGET,
    bundle: true,
    minifyWhitespace: !isDevelopment,
    sourcemap: isDevelopment ? "inline" : false,
    logLevel: "info",
  };
}

/**
 * Creates the esbuild plugin that compiles Svelte components.
 * @param {boolean} isDevelopment
 * @returns {import("esbuild").Plugin}
 */
function createSveltePlugin(isDevelopment) {
  return esbuildSvelte({
    preprocess: svelteConfig.preprocess,
    compilerOptions: {
      dev: isDevelopment,
    },
  });
}

/**
 * Creates the build options of the plugin UI.
 * @param {boolean} isDevelopment
 * @param {string} version
 * @returns {import("esbuild").BuildOptions}
 */
function createUIOptions(isDevelopment, version) {
  const environmentCondition = isDevelopment ? "development" : "production";
  const sveltePlugin = createSveltePlugin(isDevelopment);
  const inlineUIPlugin = createInlineUIPlugin();
  const packageDefinition = createPackageDefinition(version);
  return {
    entryPoints: [UI_ENTRY_PATH],
    outfile: UI_SCRIPT_PATH,
    mainFields: UI_MAIN_FIELDS,
    conditions: [...UI_CONDITIONS, environmentCondition],
    target: BUILD_TARGET,
    bundle: true,
    minifyWhitespace: !isDevelopment,
    sourcemap: isDevelopment ? "inline" : false,
    define: {
      PKG: packageDefinition,
    },
    plugins: [sveltePlugin, inlineUIPlugin],
    logLevel: "info",
  };
}

/**
 * Reads the package version.
 * @returns {Promise<string>}
 */
async function readPackageVersion() {
  const packageText = await fs.readFile(PACKAGE_PATH, "utf8");
  const packageData = JSON.parse(packageText);
  return packageData.version;
}

/**
 * Writes the plugin UI HTML from the built script and styles.
 * @returns {Promise<void>}
 */
async function writeUIHtml() {
  const scriptReading = fs.readFile(UI_SCRIPT_PATH, "utf8");
  const styleReading = fs.readFile(UI_STYLE_PATH, "utf8");
  const [script, style] = await Promise.all([scriptReading, styleReading]);
  const html = renderUIHtml(script, style);
  await fs.writeFile(UI_HTML_PATH, html);
}

/**
 * Removes the output directory, so no stale files are left from earlier builds.
 * @returns {Promise<void>}
 */
async function cleanOutputDirectory() {
  await fs.rm(OUTPUT_DIRECTORY, { recursive: true, force: true });
}

/**
 * Handles the end of each UI build: the HTML is written only from a successful build.
 * @param {import("esbuild").BuildResult} result
 * @returns {Promise<void>}
 */
async function onUIBuildEnd(result) {
  if (result.errors.length === 0) {
    await writeUIHtml();
  } else {
    console.error(`${UI_HTML_PATH} was not updated: the UI build has errors.`);
  }
}

/**
 * Creates the esbuild plugin that inlines the built UI into a single HTML file.
 * @returns {import("esbuild").Plugin}
 */
function createInlineUIPlugin() {
  return {
    name: "inline-ui",
    setup(pluginBuild) {
      pluginBuild.onEnd(onUIBuildEnd);
    },
  };
}

/**
 * Builds the plugin and its UI once, for production.
 * @returns {Promise<void>}
 */
async function buildProjects() {
  const version = await readPackageVersion();
  const pluginOptions = createPluginOptions(false);
  const uiOptions = createUIOptions(false, version);
  await cleanOutputDirectory();
  const pluginBuild = build(pluginOptions);
  const uiBuild = build(uiOptions);
  await Promise.all([pluginBuild, uiBuild]);
}

/**
 * Builds the plugin and its UI for development, and rebuilds them on changes.
 * @returns {Promise<void>}
 */
async function watchProjects() {
  const version = await readPackageVersion();
  const pluginOptions = createPluginOptions(true);
  const uiOptions = createUIOptions(true, version);
  const pluginContext = await context(pluginOptions);
  const uiContext = await context(uiOptions);
  const pluginWatch = pluginContext.watch();
  const uiWatch = uiContext.watch();
  await Promise.all([pluginWatch, uiWatch]);
}

/**
 * Handles a failed build or watch start. Errors reported by esbuild are already logged.
 * @param {unknown} error
 */
function onBuildFailure(error) {
  const isReportedByEsbuild = error instanceof Error && "errors" in error;
  if (!isReportedByEsbuild) {
    console.error(error);
  }
  console.error("Build failed.");
  process.exitCode = 1;
}

const isWatchMode = process.argv.includes("--watch");
const run = isWatchMode ? watchProjects : buildProjects;
run().catch(onBuildFailure);

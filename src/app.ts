/**
 * UI entry point: mounts the Svelte app.
 * @packageDocumentation
 */

declare global {
  const defoldHandoffUIMode: UIMode;
}

import App from "components/App/App.svelte";
import { mount } from "svelte";

/**
 * Root element the app mounts into.
 */
const target = document.getElementById("root");

/**
 * Mounted Svelte app, or null without a root element.
 */
const app = target ? mount(App, { target, props: { mode: defoldHandoffUIMode } }) : null;

export default app;

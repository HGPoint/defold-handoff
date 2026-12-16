/**
 * Error reporting helpers.
 * @packageDocumentation
 */

/**
 * Figma's error when reading variant properties of a component set with conflicting variants.
 */
const COMPONENT_SET_ERRORS_MESSAGE = "in get_variantProperties: Component set for node has existing errors";

/**
 * Readable replacement for the component set error. Atlases are component sets, so duplicate sprite names cause it.
 */
const COMPONENT_SET_ERRORS_HINT = "A component set has errors, probably duplicate variant names (in an atlas: duplicate sprite names)";

/**
 * Logs an error and shows it as a Figma notification.
 * @param error - Error to process.
 */
export function processError(error: Error) {
  const text = decipherError(error);
  console.error(error);
  console.warn(text);
  figma.notify(text);
}

/**
 * Converts Figma's error messages to a readable form.
 * @param error - Error to decipher.
 * @returns Readable error message.
 */
export function decipherError(error: Error): string {
  const isComponentSetError = error.message === COMPONENT_SET_ERRORS_MESSAGE;
  return isComponentSetError ? COMPONENT_SET_ERRORS_HINT : error.message;
}

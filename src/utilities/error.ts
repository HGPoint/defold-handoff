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
 * Converts Figma's error messages to a readable form.
 * @param error - Error to decipher.
 * @returns Readable error message.
 */
export function decipherError(error: Error): string {
  const isComponentSetError = error.message === COMPONENT_SET_ERRORS_MESSAGE;
  return isComponentSetError ? COMPONENT_SET_ERRORS_HINT : error.message;
}

/**
 * Checks whether a thrown value carries an error message. Checked by shape, since errors from Figma's sandbox may fail `instanceof Error`.
 * @param error - Thrown or rejected value.
 * @returns Whether it has a message.
 */
function hasErrorMessage(error: unknown): error is Error {
  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string";
}

/**
 * Resolves the readable text of anything thrown or rejected.
 * @param error - Thrown or rejected value.
 * @returns Readable error message.
 */
export function resolveErrorText(error: unknown): string {
  return hasErrorMessage(error) ? decipherError(error) : String(error);
}

/**
 * Logs an error and shows it as a Figma error notification.
 * @param error - Error to process; anything thrown or rejected.
 */
export function processError(error: unknown) {
  const text = resolveErrorText(error);
  console.error(error);
  console.warn(text);
  figma.notify(text, { error: true });
}

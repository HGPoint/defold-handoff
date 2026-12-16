/**
 * Clipboard helpers.
 * @packageDocumentation
 */

/**
 * Copies text to the clipboard.
 * @param data - Text to copy.
 * @returns Whether copying succeeded.
 */
export default function copyOnClipboard(data: string): boolean {
  const textarea = document.createElement("textarea");
  textarea.value = data;
  textarea.style.position = "fixed";
  textarea.style.zIndex = "-100";
  textarea.style.left = "-10000px";
  textarea.style.top = "-10000px";
  document.body.appendChild(textarea);
  textarea.select();
  const success = document.execCommand("copy");
  document.body.removeChild(textarea);
  return success;
}

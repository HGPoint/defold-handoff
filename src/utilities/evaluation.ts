/**
 * Evaluates math expressions typed in number inputs.
 * @packageDocumentation
 */

import Mexp from "math-expression-evaluator";

/**
 * Expression evaluator.
 */
const mexp = new Mexp();

/**
 * Attempts to evaluate a mathematical expression.
 * @param expression - Mathematical expression to evaluate.
 * @returns Result of the evaluation, or null if the expression is invalid.
 */
export default function evaluateExpression(expression: string): WithNull<number> {
  let result: WithNull<number>;
  try {
    result = mexp.eval(expression);
  } catch {
    result = null;
  }
  return result;
}

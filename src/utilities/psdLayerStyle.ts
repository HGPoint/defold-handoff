/**
 * Converts Figma effects and strokes into Photoshop layer styles.
 * @packageDocumentation
 */

/**
 * Figma blend modes that Photoshop layer styles support, by Photoshop name.
 */
const PSD_EFFECT_BLEND_MODES: Partial<Record<BlendMode, PSDBlendMode>> = {
  NORMAL: "normal",
  MULTIPLY: "multiply",
  SCREEN: "screen",
  OVERLAY: "overlay",
  DARKEN: "darken",
  LIGHTEN: "lighten",
  COLOR_DODGE: "color dodge",
  COLOR_BURN: "color burn",
};

/**
 * Photoshop's largest layer style size, in pixels.
 */
const PSD_MAX_EFFECT_SIZE = 250;

/**
 * Checks whether a Figma effect is shown.
 * @param effect - Figma effect.
 * @returns Whether the effect is visible.
 */
function isVisibleEffect(effect: Effect): boolean {
  return effect.visible;
}

/**
 * Checks whether a Figma effect is a shadow, which maps onto a Photoshop shadow.
 * @param effect - Figma effect.
 * @returns Whether the effect is a drop or inner shadow.
 */
export function isPSDConvertibleShadow(effect: Effect): effect is DropShadowEffect | InnerShadowEffect {
  return effect.type === "DROP_SHADOW" || effect.type === "INNER_SHADOW";
}

/**
 * Checks whether a Figma paint is shown.
 * @param paint - Figma paint.
 * @returns Whether the paint is visible.
 */
function isVisiblePaint(paint: Paint): boolean {
  return paint.visible !== false && (paint.opacity ?? 1) > 0;
}

/**
 * Checks whether a layer's strokes map onto a Photoshop stroke. Photoshop strokes follow the layer's pixels, so only text strokes, which follow the glyphs in Figma too, are converted.
 * @param source - Layer style source.
 * @returns Whether the strokes can be converted.
 */
export function canConvertPSDStroke(source: PSDLayerStyleSource): boolean {
  const visibleStrokes = source.strokes.filter(isVisiblePaint);
  const [ stroke ] = visibleStrokes;
  const hasSingleSolidStroke = visibleStrokes.length === 1 && stroke.type === "SOLID";
  const hasUniformWeight = source.strokeWeight !== null && source.strokeWeight > 0;
  return source.isText && hasSingleSolidStroke && hasUniformWeight && !source.hasDashes;
}

/**
 * Checks whether a layer has a visible stroke.
 * @param source - Layer style source.
 * @returns Whether a stroke is drawn.
 */
function hasVisibleStroke(source: PSDLayerStyleSource): boolean {
  const visibleStrokes = source.strokes.filter(isVisiblePaint);
  return visibleStrokes.length > 0 && source.strokeWeight !== 0;
}

/**
 * Calculates how much a layer's transform scales effect sizes.
 * @param linearTransform - Linear part of the layer's transform.
 * @returns Uniform scale.
 */
export function calculatePSDEffectScale(linearTransform: PSDLinearTransform): number {
  const [ a, b, c, d ] = linearTransform;
  const determinant = a * d - b * c;
  return Math.sqrt(Math.abs(determinant));
}

/**
 * Converts a Figma color with alpha to a Photoshop color and opacity.
 * @param color - Figma color, 0–1.
 * @param opacity - Extra opacity, 0–1.
 * @returns Photoshop color, 0–255, and opacity, 0–1.
 */
export function convertPSDEffectColor(color: RGB | RGBA, opacity: number): PSDEffectColorData {
  const alpha = "a" in color ? color.a : 1;
  const red = Math.round(color.r * 255);
  const green = Math.round(color.g * 255);
  const blue = Math.round(color.b * 255);
  return {
    color: { r: red, g: green, b: blue },
    opacity: alpha * opacity,
  };
}

/**
 * Converts a Figma blend mode to a Photoshop one, normal when Photoshop has no match.
 * @param blendMode - Figma blend mode.
 * @returns Photoshop blend mode.
 */
function convertPSDEffectBlendMode(blendMode: BlendMode): PSDBlendMode {
  return PSD_EFFECT_BLEND_MODES[blendMode] ?? "normal";
}

/**
 * Calculates a Photoshop light angle from a shadow offset on the canvas; Photoshop casts the shadow away from the light.
 * @param offsetX - Shadow offset to the right.
 * @param offsetY - Shadow offset downwards.
 * @returns Angle in degrees, -180 to 180.
 */
export function calculatePSDShadowAngle(offsetX: number, offsetY: number): number {
  const radians = Math.atan2(offsetY, -offsetX);
  const degrees = radians * 180 / Math.PI;
  return Math.round(degrees);
}

/**
 * Moves a Figma shadow offset, which turns with the layer, onto the canvas.
 * @param offset - Offset in the layer's space.
 * @param linearTransform - Linear part of the layer's transform.
 * @returns Offset on the canvas, y-down.
 */
function transformPSDShadowOffset(offset: Vector, linearTransform: PSDLinearTransform): Vector {
  const [ a, b, c, d ] = linearTransform;
  const x = a * offset.x + c * offset.y;
  const y = b * offset.x + d * offset.y;
  return { x, y };
}

/**
 * Converts a Figma shadow to a Photoshop shadow: size is blur plus spread, and spread becomes the solid share of it.
 * @param effect - Figma drop or inner shadow.
 * @param linearTransform - Linear part of the layer's transform.
 * @returns Photoshop shadow.
 */
export function convertPSDShadow(effect: DropShadowEffect | InnerShadowEffect, linearTransform: PSDLinearTransform) {
  const scale = calculatePSDEffectScale(linearTransform);
  const canvasOffset = transformPSDShadowOffset(effect.offset, linearTransform);
  const distance = Math.hypot(canvasOffset.x, canvasOffset.y);
  const angle = calculatePSDShadowAngle(canvasOffset.x, canvasOffset.y);
  const blur = effect.radius * scale;
  const spread = Math.max(effect.spread ?? 0, 0) * scale;
  const size = Math.min(blur + spread, PSD_MAX_EFFECT_SIZE);
  const chokePercent = size > 0 ? Math.round(Math.min(spread / size, 1) * 100) : 0;
  const { color, opacity } = convertPSDEffectColor(effect.color, 1);
  const blendMode = convertPSDEffectBlendMode(effect.blendMode);
  const layerConceals = effect.type === "DROP_SHADOW" ? !effect.showShadowBehindNode : undefined;
  return {
    enabled: true,
    present: true,
    showInDialog: true,
    color,
    opacity,
    blendMode,
    angle,
    useGlobalLight: false,
    distance: { units: "Pixels" as const, value: Math.round(distance) },
    size: { units: "Pixels" as const, value: Math.round(size) },
    choke: { units: "Pixels" as const, value: chokePercent },
    ...(layerConceals === undefined ? {} : { layerConceals }),
  };
}

/**
 * Converts a Figma text stroke to a Photoshop stroke.
 * @param source - Layer style source with a single solid stroke.
 * @returns Photoshop stroke.
 */
export function convertPSDStroke(source: PSDLayerStyleSource) {
  const visibleStrokes = source.strokes.filter(isVisiblePaint);
  const [ stroke ] = visibleStrokes as SolidPaint[];
  const scale = calculatePSDEffectScale(source.linearTransform);
  const weight = (source.strokeWeight ?? 0) * scale;
  const size = Math.max(1, Math.round(weight));
  const position = source.strokeAlign.toLowerCase() as "inside" | "center" | "outside";
  const { color, opacity } = convertPSDEffectColor(stroke.color, stroke.opacity ?? 1);
  const blendMode = convertPSDEffectBlendMode(stroke.blendMode ?? "NORMAL");
  return {
    enabled: true,
    present: true,
    showInDialog: true,
    fillType: "color" as const,
    position,
    size: { units: "Pixels" as const, value: size },
    color,
    opacity,
    blendMode,
  };
}

/**
 * Builds a Photoshop layer style from shadows and an optional stroke.
 * @param shadows - Figma shadows to convert.
 * @param source - Layer style source.
 * @param convertStroke - Whether to convert the stroke.
 * @returns Layer style, or undefined when there is nothing to convert.
 */
function buildPSDLayerEffects(shadows: (DropShadowEffect | InnerShadowEffect)[], source: PSDLayerStyleSource, convertStroke: boolean): PSDLayerEffectsData | undefined {
  const dropShadows = shadows.filter((effect) => effect.type === "DROP_SHADOW");
  const innerShadows = shadows.filter((effect) => effect.type === "INNER_SHADOW");
  const effects: PSDLayerEffectsData = {};
  if (dropShadows.length > 0) {
    effects.dropShadow = dropShadows.map((effect) => convertPSDShadow(effect, source.linearTransform));
  }
  if (innerShadows.length > 0) {
    effects.innerShadow = innerShadows.map((effect) => convertPSDShadow(effect, source.linearTransform));
  }
  if (convertStroke) {
    const stroke = convertPSDStroke(source);
    effects.stroke = [ stroke ];
  }
  const hasEffects = Object.keys(effects).length > 0;
  return hasEffects ? effects : undefined;
}

/**
 * Decides which of a layer's effects become a Photoshop layer style and which stay in the rendered image.
 * @param source - Layer style source.
 * @param convertAll - Whether nothing can stay rendered (live text); unconvertible effects are then dropped.
 * @returns Layer style plan.
 */
export function planPSDLayerStyle(source: PSDLayerStyleSource, convertAll: boolean): PSDLayerStylePlan {
  const visibleEffects = source.effects.filter(isVisibleEffect);
  const shadows = visibleEffects.filter(isPSDConvertibleShadow);
  const otherEffects = visibleEffects.filter((effect) => !isPSDConvertibleShadow(effect));
  const strokeVisible = hasVisibleStroke(source);
  const convertStroke = strokeVisible && canConvertPSDStroke(source);
  const strokeLeftOver = strokeVisible && !convertStroke;
  const effects = buildPSDLayerEffects(shadows, source, convertStroke);
  const leftOverCount = otherEffects.length + (strokeLeftOver ? 1 : 0);
  return {
    effects,
    keptEffects: convertAll ? [] : otherEffects,
    keepStrokes: strokeLeftOver && !convertAll,
    droppedCount: convertAll ? leftOverCount : 0,
  };
}

/**
 * Checks whether a plan changes how the layer has to be rendered.
 * @param plan - Layer style plan.
 * @param source - Layer style source.
 * @returns Whether effects or strokes must be removed before rendering.
 */
export function isPSDRenderChanged(plan: PSDLayerStylePlan, source: PSDLayerStyleSource): boolean {
  const visibleEffectCount = source.effects.filter(isVisibleEffect).length;
  const effectsRemoved = plan.keptEffects.length !== visibleEffectCount;
  const strokesRemoved = hasVisibleStroke(source) && !plan.keepStrokes;
  return effectsRemoved || strokesRemoved;
}

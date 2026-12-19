/**
 * Pads the additional info blocks of layer records in written PSD files to 4 bytes, as Photoshop does: ag-psd pads some (layer effects, text) to 2, and Photopea then misreads the rest of the file.
 * @packageDocumentation
 */

/**
 * Alignment Photoshop pads layer info blocks and the layer info section to.
 */
const PSD_BLOCK_ALIGNMENT = 4;

/**
 * Size of the PSD file header.
 */
const PSD_HEADER_SIZE = 26;

/**
 * Counts the zero bytes that align a length.
 * @param length - Length in bytes.
 * @param alignment - Alignment in bytes.
 * @returns Padding byte count.
 */
export function calculatePSDPadding(length: number, alignment: number): number {
  const remainder = length % alignment;
  return remainder === 0 ? 0 : alignment - remainder;
}

/**
 * Skips a section that starts with its 4-byte length.
 * @param view - File bytes.
 * @param offset - Section offset.
 * @returns Offset after the section.
 */
function skipPSDSection(view: DataView, offset: number): number {
  const length = view.getUint32(offset);
  return offset + 4 + length;
}

/**
 * Finds the additional info blocks of one layer record that need padding.
 * @param view - File bytes.
 * @param recordOffset - Layer record offset.
 * @returns Padding plan for the record and the offset after it.
 */
function planPSDLayerRecordPadding(view: DataView, recordOffset: number): { plan: PSDPaddingPlan, nextOffset: number } {
  const channelCountOffset = recordOffset + 16;
  const channelCount = view.getUint16(channelCountOffset);
  const extraLengthOffset = channelCountOffset + 2 + channelCount * 6 + 12;
  const extraLength = view.getUint32(extraLengthOffset);
  const extraStart = extraLengthOffset + 4;
  const extraEnd = extraStart + extraLength;
  const maskEnd = skipPSDSection(view, extraStart);
  const rangesEnd = skipPSDSection(view, maskEnd);
  const nameLength = view.getUint8(rangesEnd);
  const namePadding = calculatePSDPadding(nameLength + 1, PSD_BLOCK_ALIGNMENT);
  const blocksStart = rangesEnd + 1 + nameLength + namePadding;
  const insertions = collectPSDBlockInsertions(view, blocksStart, extraEnd);
  const addedLength = insertions.reduce((total, insertion) => total + insertion.count, 0);
  const lengthUpdates = insertions.map((insertion) => insertion.lengthUpdate);
  const extraUpdates = addedLength > 0 ? [ { offset: extraLengthOffset, value: extraLength + addedLength } ] : [];
  const plan: PSDPaddingPlan = {
    insertions: insertions.map(({ offset, count }) => ({ offset, count })),
    lengthUpdates: [ ...lengthUpdates, ...extraUpdates ],
  };
  return { plan, nextOffset: extraEnd };
}

/**
 * Walks a layer record's additional blocks and finds those with unaligned lengths.
 * @param view - File bytes.
 * @param blocksStart - Offset of the first block.
 * @param blocksEnd - Offset after the last block.
 * @returns Insertions, each with its block's new length.
 */
function collectPSDBlockInsertions(view: DataView, blocksStart: number, blocksEnd: number) {
  const insertions: (PSDByteInsertion & { lengthUpdate: PSDLengthUpdate })[] = [];
  let offset = blocksStart;
  while (offset + 12 <= blocksEnd) {
    const lengthOffset = offset + 8;
    const length = view.getUint32(lengthOffset);
    const dataEnd = lengthOffset + 4 + length;
    const padding = calculatePSDPadding(length, PSD_BLOCK_ALIGNMENT);
    if (padding > 0) {
      insertions.push({ offset: dataEnd, count: padding, lengthUpdate: { offset: lengthOffset, value: length + padding } });
    }
    offset = dataEnd;
  }
  return insertions;
}

/**
 * Plans the padding of every layer info block, with the section lengths that grow with it.
 * @param bytes - PSD file.
 * @returns Padding plan, empty when nothing needs padding.
 */
export function planPSDLayerBlocksPadding(bytes: Uint8Array): PSDPaddingPlan {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const colorModeEnd = skipPSDSection(view, PSD_HEADER_SIZE);
  const layerMaskLengthOffset = skipPSDSection(view, colorModeEnd);
  const layerMaskLength = view.getUint32(layerMaskLengthOffset);
  const layerInfoLengthOffset = layerMaskLengthOffset + 4;
  const layerInfoLength = layerMaskLength > 0 ? view.getUint32(layerInfoLengthOffset) : 0;
  const emptyPlan: PSDPaddingPlan = { insertions: [], lengthUpdates: [] };
  if (layerInfoLength === 0) {
    return emptyPlan;
  }
  const layerInfoStart = layerInfoLengthOffset + 4;
  const layerCount = Math.abs(view.getInt16(layerInfoStart));
  const recordsPlan = planPSDLayerRecordsPadding(view, layerInfoStart + 2, layerCount);
  const addedLength = recordsPlan.insertions.reduce((total, insertion) => total + insertion.count, 0);
  const sectionPadding = calculatePSDPadding(layerInfoLength + addedLength, PSD_BLOCK_ALIGNMENT);
  const sectionInsertions = addedLength > 0 && sectionPadding > 0 ? [ { offset: layerInfoStart + layerInfoLength, count: sectionPadding } ] : [];
  const totalAdded = addedLength + (sectionInsertions.length > 0 ? sectionPadding : 0);
  const sectionUpdates = totalAdded > 0 ? [
    { offset: layerInfoLengthOffset, value: layerInfoLength + totalAdded },
    { offset: layerMaskLengthOffset, value: layerMaskLength + totalAdded },
  ] : [];
  return {
    insertions: [ ...recordsPlan.insertions, ...sectionInsertions ],
    lengthUpdates: [ ...recordsPlan.lengthUpdates, ...sectionUpdates ],
  };
}

/**
 * Plans the padding of every layer record.
 * @param view - File bytes.
 * @param firstRecordOffset - Offset of the first layer record.
 * @param layerCount - Number of layer records.
 * @returns Padding plan of all records.
 */
function planPSDLayerRecordsPadding(view: DataView, firstRecordOffset: number, layerCount: number): PSDPaddingPlan {
  const insertions: PSDByteInsertion[] = [];
  const lengthUpdates: PSDLengthUpdate[] = [];
  let recordOffset = firstRecordOffset;
  for (let index = 0; index < layerCount; index++) {
    const { plan, nextOffset } = planPSDLayerRecordPadding(view, recordOffset);
    insertions.push(...plan.insertions);
    lengthUpdates.push(...plan.lengthUpdates);
    recordOffset = nextOffset;
  }
  return { insertions, lengthUpdates };
}

/**
 * Applies a padding plan to a copy of the file.
 * @param bytes - PSD file.
 * @param plan - Padding plan with offsets into the original file.
 * @returns Padded file.
 */
export function applyPSDPaddingPlan(bytes: Uint8Array, plan: PSDPaddingPlan): Uint8Array {
  const updated = new Uint8Array(bytes);
  const updatedView = new DataView(updated.buffer);
  plan.lengthUpdates.forEach(({ offset, value }) => updatedView.setUint32(offset, value));
  const insertions = [ ...plan.insertions ].sort((first, second) => first.offset - second.offset);
  const addedLength = insertions.reduce((total, insertion) => total + insertion.count, 0);
  const result = new Uint8Array(updated.length + addedLength);
  let readOffset = 0;
  let writeOffset = 0;
  for (const insertion of insertions) {
    const segment = updated.subarray(readOffset, insertion.offset);
    result.set(segment, writeOffset);
    writeOffset += segment.length + insertion.count;
    readOffset = insertion.offset;
  }
  const tail = updated.subarray(readOffset);
  result.set(tail, writeOffset);
  return result;
}

/**
 * Pads every layer info block of a written PSD file to 4 bytes.
 * @param bytes - PSD file from ag-psd.
 * @returns PSD file Photopea and Photoshop both read.
 */
export function padPSDLayerBlocks(bytes: Uint8Array): Uint8Array {
  const plan = planPSDLayerBlocksPadding(bytes);
  return plan.insertions.length > 0 ? applyPSDPaddingPlan(bytes, plan) : bytes;
}

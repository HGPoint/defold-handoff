type TooltipContentData = {
  text: string,
  example?: string,
};

type TooltipAnchorData = {
  top: number,
  bottom: number,
  left: number,
  right: number,
};

type TooltipSizeData = {
  width: number,
  height: number,
};

type TooltipPositionData = {
  top: number,
  left: number,
};

type TooltipData = {
  ownerId: string,
  content: TooltipContentData,
  anchor: TooltipAnchorData,
  isPinned: boolean,
};

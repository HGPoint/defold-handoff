/**
 * Orders layers in the Figma layers panel to match a sorted order.
 * @packageDocumentation
 */

type ChildOrderAccumulator = {
  order: string[],
  remainingIds: string[],
}

/**
 * Resolves the new child order of a parent, so the sorted children read top to bottom in the layers panel.
 * Figma lists children bottom to top (the last child is at the top of the panel), so the sorted ids fill the slots the sorted children
 * already occupy, in reverse. Children that are not sorted keep their slots.
 * @param childIds - The ids of the parent's children, in their current order.
 * @param sortedIds - The ids of the children to sort, in the order they should read top to bottom in the layers panel.
 * @returns The ids of all children, in their new order.
 */
export function resolveSortedChildOrder(childIds: string[], sortedIds: string[]): string[] {
  const sortedIdSet = new Set(sortedIds);
  const bottomToTopIds = [ ...sortedIds ].reverse();
  const initialAccumulator: ChildOrderAccumulator = { order: [], remainingIds: bottomToTopIds };
  const { order } = childIds.reduce(({ order, remainingIds }: ChildOrderAccumulator, childId: string): ChildOrderAccumulator => {
    const isSorted = sortedIdSet.has(childId) && remainingIds.length > 0;
    const nextId = isSorted ? remainingIds[0] : childId;
    const nextRemainingIds = isSorted ? remainingIds.slice(1) : remainingIds;
    return { order: [ ...order, nextId ], remainingIds: nextRemainingIds };
  }, initialAccumulator);
  return order;
}

/**
 * Moves the child to the index, if it is not there yet.
 * @param parent - The parent layer.
 * @param child - The child to move.
 * @param index - The index to move the child to.
 */
function moveChildToIndex(parent: ChildrenMixin, child: SceneNode, index: number) {
  const currentChild = parent.children[index];
  if (currentChild?.id !== child.id) {
    parent.insertChild(index, child);
  }
}

/**
 * Reorders the children of a parent as given. Each child is moved down to its index in turn, so the children before it are already in place.
 * @param parent - The parent layer.
 * @param orderedIds - The ids of the children, in their new order.
 */
export function applyChildOrder(parent: ChildrenMixin, orderedIds: string[]) {
  const childrenById = new Map(parent.children.map(child => [ child.id, child ]));
  orderedIds.forEach((id, index) => {
    const child = childrenById.get(id);
    if (child) {
      moveChildToIndex(parent, child, index);
    }
  });
}

/**
 * Reorders the given children of a parent in the layers panel, so they read top to bottom in the given order.
 * @param parent - The parent layer.
 * @param sortedChildren - The children to reorder, in the order they should read top to bottom.
 */
export function reorderChildrenInLayersPanel(parent: ChildrenMixin, sortedChildren: SceneNode[]) {
  const childIds = parent.children.map(child => child.id);
  const sortedIds = sortedChildren.map(child => child.id);
  const orderedIds = resolveSortedChildOrder(childIds, sortedIds);
  applyChildOrder(parent, orderedIds);
}

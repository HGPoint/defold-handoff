/**
 * Reorders children in the layers panel.
 * @packageDocumentation
 */

/**
 * Child order being built.
 */
type ChildOrderAccumulator = {
  order: string[],
  remainingIds: string[],
}

/**
 * Gets a new child order where the sorted children read top to bottom.
 * @param childIds - Child ids, in current order.
 * @param sortedIds - Ids to sort, in the order to read.
 * @returns Ids of all children, in their new order.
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
 * @param parent - Parent layer.
 * @param child - Child to move.
 * @param index - Index to move the child to.
 */
function moveChildToIndex(parent: ChildrenMixin, child: SceneNode, index: number) {
  const currentChild = parent.children[index];
  if (currentChild?.id !== child.id) {
    parent.insertChild(index, child);
  }
}

/**
 * Reorders the children of a parent as given.
 * @param parent - Parent layer.
 * @param orderedIds - Ids of the children, in their new order.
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
 * Reorders children so they read top to bottom in the given order.
 * @param parent - Parent layer.
 * @param sortedChildren - Children, in the order to read.
 */
export function reorderChildrenInLayersPanel(parent: ChildrenMixin, sortedChildren: SceneNode[]) {
  const childIds = parent.children.map(child => child.id);
  const sortedIds = sortedChildren.map(child => child.id);
  const orderedIds = resolveSortedChildOrder(childIds, sortedIds);
  applyChildOrder(parent, orderedIds);
}

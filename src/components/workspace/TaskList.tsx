"use client";

import { useId, useState } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { SortableTaskRow, TaskRowContent } from "./TaskRow";
import type { TaskFilter } from "./FilterToolbar";
import type { ItemDto } from "@/lib/lists/service";

export function TaskList({
  items,
  visibleItems,
  filter,
  canEdit,
  onToggle,
  onUpdate,
  onDelete,
  onReorder,
}: {
  items: ItemDto[];
  visibleItems: ItemDto[];
  filter: TaskFilter;
  canEdit: boolean;
  onToggle: (item: ItemDto) => void;
  onUpdate: (
    itemId: string,
    patch: { text?: string; dueDate?: string | null }
  ) => Promise<void>;
  onDelete: (item: ItemDto) => void;
  onReorder: (orderedIds: string[]) => void;
}) {
  const dndId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 140, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeItem = activeId
    ? items.find((i) => i.id === activeId) ?? null
    : null;

  const getItemLabel = (id: string | number) => {
    const found = items.find((i) => i.id === String(id));
    return found ? `"${found.text}"` : "task";
  };

  const announcements = {
    onDragStart({ active }: { active: { id: string | number } }) {
      return `Picked up ${getItemLabel(active.id)}. Use arrow keys to move, space to drop, escape to cancel.`;
    },
    onDragOver({
      active,
      over,
    }: {
      active: { id: string | number };
      over: { id: string | number } | null;
    }) {
      if (over) {
        return `Moved ${getItemLabel(active.id)} over ${getItemLabel(over.id)}.`;
      }
      return `${getItemLabel(active.id)} is no longer over a droppable position.`;
    },
    onDragEnd({
      active,
      over,
    }: {
      active: { id: string | number };
      over: { id: string | number } | null;
    }) {
      if (over) {
        return `Dropped ${getItemLabel(active.id)} at position of ${getItemLabel(over.id)}.`;
      }
      return `Dropped ${getItemLabel(active.id)}.`;
    },
    onDragCancel({ active }: { active: { id: string | number } }) {
      return `Reordering cancelled for ${getItemLabel(active.id)}.`;
    },
  };

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const visibleIds = visibleItems.map((it) => it.id);
    const oldVisibleIdx = visibleIds.indexOf(String(active.id));
    const newVisibleIdx = visibleIds.indexOf(String(over.id));
    if (oldVisibleIdx === -1 || newVisibleIdx === -1) return;

    // Reorder within visible subset and merge back into full list preserving hidden slots
    const reorderedVisibleIds = arrayMove(
      visibleIds,
      oldVisibleIdx,
      newVisibleIdx
    );
    const visibleSet = new Set(visibleIds);
    let cursor = 0;
    const mergedFullOrder = items.map((it) => {
      if (visibleSet.has(it.id)) {
        const nextId = reorderedVisibleIds[cursor];
        cursor += 1;
        return nextId;
      }
      return it.id;
    });

    onReorder(mergedFullOrder);
  }

  if (visibleItems.length === 0) {
    const emptyCopy =
      items.length === 0
        ? {
            icon: ClipboardList,
            title: "No tasks yet",
            subtitle: canEdit
              ? "Add your first task above to get started."
              : "This list has no tasks right now.",
          }
        : filter === "open"
          ? {
              icon: CheckCircle2,
              title: "All caught up",
              subtitle: "Every task in this list is completed.",
            }
          : {
              icon: ClipboardList,
              title: "Nothing completed yet",
              subtitle: "Tasks you check off will show up here.",
            };

    const Icon = emptyCopy.icon;
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-14 text-center">
        <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-muted)]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-[14.5px] font-medium text-[var(--text-primary)]">
          {emptyCopy.title}
        </p>
        <p className="mt-1 text-[13px] text-[var(--text-muted)]">
          {emptyCopy.subtitle}
        </p>
      </div>
    );
  }

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ announcements }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <SortableContext
        items={visibleItems.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul aria-label="Tasks" className="space-y-2">
          {visibleItems.map((item) => (
            <SortableTaskRow
              key={item.id}
              item={item}
              canEdit={canEdit}
              onToggle={onToggle}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </SortableContext>

      <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
        {activeItem ? (
          <TaskRowContent
            item={activeItem}
            canEdit={canEdit}
            isOverlay
            onToggle={() => {}}
            onUpdate={async () => {}}
            onDelete={() => {}}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

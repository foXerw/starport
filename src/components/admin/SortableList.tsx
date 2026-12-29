import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import Sortable from 'sortablejs';

export function SortableList({
  disabled,
  move,
  children,
}: {
  disabled: boolean;
  move: (a: number, b: number) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const handler = useRef(move);
  handler.current = move;
  useEffect(() => {
    const root = ref.current!;
    const sortable = Sortable.create(root, {
      handle: '.grip',
      animation: 160,
      disabled,
      onEnd: ({ oldIndex, newIndex, item }) => {
        if (oldIndex == null || newIndex == null || oldIndex === newIndex) return;
        // Restore React's DOM order before committing the new order to state.
        item.remove();
        root.insertBefore(item, root.children[oldIndex] || null);
        handler.current(oldIndex, newIndex);
      },
    });
    return () => sortable.destroy();
  }, [disabled]);
  return <div ref={ref}>{children}</div>;
}

export function Order({
  name,
  index,
  total,
  disabled,
  move,
}: {
  name: string;
  index: number;
  total: number;
  disabled: boolean;
  move: (a: number, b: number) => void;
}) {
  return (
    <div className="ordering">
      <span className="grip" title={disabled ? '清除筛选后可排序' : '拖动排序'} aria-disabled={disabled}>
        <GripVertical size={18} />
      </span>
      <button
        aria-label={'上移' + name}
        disabled={disabled || !index}
        onClick={() => move(index, index - 1)}
      >
        <ArrowUp size={14} />
      </button>
      <button
        aria-label={'下移' + name}
        disabled={disabled || index === total - 1}
        onClick={() => move(index, index + 1)}
      >
        <ArrowDown size={14} />
      </button>
    </div>
  );
}

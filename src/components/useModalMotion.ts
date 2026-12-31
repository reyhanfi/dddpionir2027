import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type SyntheticEvent, type TransitionEvent } from 'react';

/** Native modal focus isolation with reversible entrance/exit transitions. */
export function useModalMotion(onDismiss: () => void, { open = true, blocked = false }: { open?: boolean; blocked?: boolean } = {}) {
  const ref = useRef<HTMLDialogElement>(null);
  const callback = useRef(onDismiss);
  const locked = useRef(blocked);
  callback.current = onDismiss;
  locked.current = blocked;
  const target = useRef(false);
  const pressedBackdrop = useRef(false);
  const frame = useRef(0);
  const timer = useRef(0);
  const [visible, setVisible] = useState(false);
  const cancelPending = () => { cancelAnimationFrame(frame.current); window.clearTimeout(timer.current); };
  const finish = () => {
    const node = ref.current;
    if (target.current || !node?.open) return;
    node.close();
    callback.current();
  };
  const close = (force = false) => {
    if (locked.current && !force) return;
    cancelPending();
    target.current = false;
    setVisible(false);
    const node = ref.current;
    if (!node?.open) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || getComputedStyle(node).opacity === '0') finish();
    else timer.current = window.setTimeout(finish, 260);
  };
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    cancelPending();
    if (open) {
      target.current = true;
      if (!node.open) node.showModal();
      frame.current = requestAnimationFrame(() => { frame.current = requestAnimationFrame(() => { if (target.current) setVisible(true); }); });
    } else close(true);
    return cancelPending;
  }, [open]);
  const outside = (node: HTMLDialogElement, x: number, y: number) => {
    const rect = node.getBoundingClientRect();
    return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
  };
  return {
    close: () => close(),
    complete: () => close(true),
    dialogProps: {
      ref,
      'data-visible': visible,
      onCancel: (event: SyntheticEvent<HTMLDialogElement>) => { event.preventDefault(); event.stopPropagation(); close(); },
      onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
        pressedBackdrop.current = event.target === event.currentTarget && outside(event.currentTarget, event.clientX, event.clientY);
      },
      onClick: (event: MouseEvent<HTMLDialogElement>) => {
        if (pressedBackdrop.current && event.target === event.currentTarget && outside(event.currentTarget, event.clientX, event.clientY)) close();
        pressedBackdrop.current = false;
      },
      onTransitionEnd: (event: TransitionEvent<HTMLDialogElement>) => {
        if (event.target === event.currentTarget && event.propertyName === 'opacity' && !target.current) finish();
      },
    },
  };
}

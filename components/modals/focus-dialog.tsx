"use client";
import { useEffect,useRef,useState,type ReactNode } from "react";
import {createPortal} from "react-dom";
export default function FocusDialog({
  children,
  onClose,
  busy = false,
  labelledBy = "modal-title",
}: {
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  labelledBy?: string;
}) {
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const ref = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  const working = useRef(busy);
  close.current = onClose;
  working.current = busy;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const root = ref.current;
    if (!root) return;
    const shell = document.querySelector(".main-shell") as HTMLElement | null;
    const sidebar = document.querySelector(".sidebar") as HTMLElement | null;
    const before = [shell?.inert, sidebar?.inert];
    if (shell) shell.inert = true;
    if (sidebar) sidebar.inert = true;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const candidates = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]',
        ),
      ).filter((el) => el.getClientRects().length > 0);
    (candidates()[0] || root).focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!working.current) close.current();
      }
      if (e.key === "Tab") {
        const controls = candidates();
        const first = controls[0],
          last = controls.at(-1);
        if (!first) {
          e.preventDefault();
          root!.focus();
          return;
        }
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            !root!.contains(document.activeElement))
        ) {
          e.preventDefault();
          last?.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            !root!.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    function contain(e: FocusEvent) {
      if (!root!.contains(e.target as Node)) (candidates()[0] || root!).focus();
    }
    document.addEventListener("keydown", key, true);
    document.addEventListener("focusin", contain);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("focusin", contain);
      document.body.style.overflow = overflow;
      if (shell) shell.inert = before[0] || false;
      if (sidebar) sidebar.inert = before[1] || false;
      if (previous?.isConnected) previous.focus();
    };
  }, [ready]);
  if(!ready)return null;
  return createPortal(
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <section
        ref={ref}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-busy={busy}
        tabIndex={-1}
      >
        {children}
      </section>
    </div>,document.body
  );
}

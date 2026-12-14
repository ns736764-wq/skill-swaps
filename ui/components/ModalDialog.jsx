import { useEffect, useRef, useState } from 'react';

let supportsDisplayTransition;

function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayer(dialog) {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) dialog.close();
}

export function ModalDialog({ open, onClose, labelledBy, className = '', children }) {
  const ref = useRef(null);
  const openRef = useRef(open);
  openRef.current = open;

  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      setClosing(false);
      dialog.removeAttribute('data-closing');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      setClosing(true);
      closeTopLayer(dialog);
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleCancel = (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        setClosing(true);
        closeTopLayer(dialog);
      }
    };

    const handleClose = () => {
      dialog.removeAttribute('data-closing');
      dialog.returnValue = '';
      setClosing(false);
      if (openRef.current) onClose?.();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={`ss-dialog ${className}`.trim()}
      aria-labelledby={labelledBy}
      closedby="closerequest"
    >
      {open || closing ? children : null}
    </dialog>
  );
}

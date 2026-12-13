// Notifications (toasts) et boîte de confirmation de l'admin.
// useToast()  → toast.success('Enregistré'), toast.error('…'), toast.info('…')
// useConfirm() → if (await confirm({ title, message, danger: true })) …
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FaCircleCheck, FaCircleExclamation, FaCircleInfo, FaTriangleExclamation, FaXmark } from 'react-icons/fa6';

const ToastContext = createContext(null);
const ConfirmContext = createContext(null);

const ICONS = { success: FaCircleCheck, error: FaCircleExclamation, info: FaCircleInfo };

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (type, message, opts = {}) => {
      const id = ++idRef.current;
      setToasts((t) => [...t.slice(-3), { id, type, message, action: opts.action }]);
      setTimeout(() => dismiss(id), opts.duration || (type === 'error' ? 6000 : 3200));
      return id;
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (m, o) => push('success', m, o),
      error: (m, o) => push('error', m, o),
      info: (m, o) => push('info', m, o),
    }),
    [push]
  );

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        setDialog({
          title: 'Confirmer',
          confirmLabel: 'Confirmer',
          cancelLabel: 'Annuler',
          ...(typeof opts === 'string' ? { message: opts } : opts),
          resolve,
        });
      }),
    []
  );

  const close = (value) => {
    dialog?.resolve(value);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        <div className="adm-toasts" role="status" aria-live="polite">
          <AnimatePresence initial={false}>
            {toasts.map((t) => {
              const Icon = ICONS[t.type];
              return (
                <motion.div
                  key={t.id}
                  className={`adm-toast is-${t.type}`}
                  layout
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 40 }}
                  transition={{ duration: 0.22 }}
                >
                  <Icon size={16} className="adm-toast-icon" />
                  <span>{t.message}</span>
                  {t.action && (
                    <button
                      className="adm-toast-action"
                      onClick={() => {
                        t.action.onClick();
                        dismiss(t.id);
                      }}
                    >
                      {t.action.label}
                    </button>
                  )}
                  <button className="adm-toast-close" onClick={() => dismiss(t.id)} aria-label="Fermer">
                    <FaXmark size={11} />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {dialog && (
            <motion.div
              className="adm-dialog-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={(e) => e.target === e.currentTarget && close(false)}
            >
              <motion.div
                className="adm-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="adm-dialog-title"
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.2 }}
              >
                <div className={`adm-dialog-icon ${dialog.danger ? 'is-danger' : ''}`}>
                  {dialog.danger ? <FaTriangleExclamation size={18} /> : <FaCircleInfo size={18} />}
                </div>
                <h3 id="adm-dialog-title">{dialog.title}</h3>
                {dialog.message && <p>{dialog.message}</p>}
                <div className="adm-dialog-actions">
                  <button className="btn btn-outline btn-sm" onClick={() => close(false)}>
                    {dialog.cancelLabel}
                  </button>
                  <button
                    className={`btn btn-sm ${dialog.danger ? 'adm-btn-danger' : 'btn-primary'}`}
                    onClick={() => close(true)}
                    autoFocus
                  >
                    {dialog.confirmLabel}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

const noopToast = { success() {}, error() {}, info() {} };
export function useToast() {
  return useContext(ToastContext) || noopToast;
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  return ctx || ((o) => Promise.resolve(window.confirm(typeof o === 'string' ? o : o.message || o.title)));
}

/** Raccourci pour une suppression : question → confirmation rouge. */
export function useConfirmDelete() {
  const confirm = useConfirm();
  return (question) =>
    confirm({
      title: question,
      message: 'Cette action est irréversible.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
}

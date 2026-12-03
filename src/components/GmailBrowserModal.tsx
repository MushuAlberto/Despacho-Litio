import React, { useState, useMemo, useEffect } from 'react';
import { Mail, X, Copy, Check, ExternalLink, Globe, AlertCircle } from 'lucide-react';

interface GmailBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  gmailUrl: string;
  subject: string;
  to: string;
  cc: string;
}

export const GmailBrowserModal: React.FC<GmailBrowserModalProps> = ({
  isOpen,
  onClose,
  gmailUrl,
  subject,
  to,
  cc,
}) => {
  const [copied, setCopied] = useState(false);
  const [chromeFallbackNotice, setChromeFallbackNotice] = useState(false);

  const { isCurrentEdge, isCurrentChrome } = useMemo(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const edge = /Edg\//i.test(ua);
    const chrome = /Chrome\//i.test(ua) && !edge;
    return { isCurrentEdge: edge, isCurrentChrome: chrome };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setCopied(false);
      setChromeFallbackNotice(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const copyGmailLink = async () => {
    if (!gmailUrl) return;
    try {
      await navigator.clipboard.writeText(gmailUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const handleChromeNonNativeClick = async () => {
    await copyGmailLink();
    setChromeFallbackNotice(true);
  };

  const edgeHref = isCurrentEdge ? gmailUrl : `microsoft-edge:${gmailUrl}`;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-browser-modal-title"
    >
      <div className="bg-white w-full max-w-lg rounded-[1.75rem] shadow-2xl border border-slate-200 overflow-hidden flex flex-col text-left">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#461D77] to-[#7177EC] px-6 py-5 flex justify-between items-center shrink-0 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 text-white flex items-center justify-center">
              <Mail size={18} />
            </div>
            <div>
              <h3 id="gmail-browser-modal-title" className="text-base font-black tracking-tight leading-none uppercase">
                Compartir por Gmail
              </h3>
              <p className="text-[11px] text-purple-100 mt-1">
                Seleccione el navegador para abrir el borrador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white transition-colors bg-white/10 hover:bg-white/20 rounded-xl cursor-pointer"
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Email summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs">
            <div className="flex items-baseline gap-2">
              <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 shrink-0">Asunto:</span>
              <span className="font-semibold text-slate-800 truncate">{subject}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 shrink-0">Para:</span>
              <span className="text-slate-600 truncate">{to}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 shrink-0">CC:</span>
              <span className="text-slate-500 truncate">{cc}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              ¿En qué navegador deseas abrir Gmail?
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Google Chrome option */}
              {isCurrentChrome ? (
                <a
                  href={gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setTimeout(onClose, 150);
                  }}
                  className="group flex flex-col justify-between p-4 rounded-2xl border-2 border-slate-200 hover:border-[#461D77] bg-white hover:bg-[#F8F5FC] transition-all cursor-pointer text-left"
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-600">
                      <Globe size={20} />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      Navegador actual
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800 group-hover:text-[#461D77]">Google Chrome</span>
                      <ExternalLink size={14} className="text-slate-400 group-hover:text-[#461D77]" />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Abrir nueva pestaña en Chrome</p>
                  </div>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleChromeNonNativeClick}
                  className="group flex flex-col justify-between p-4 rounded-2xl border-2 border-slate-200 hover:border-[#461D77] bg-white hover:bg-[#F8F5FC] transition-all cursor-pointer text-left"
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-600">
                      <Globe size={20} />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                      Copiar enlace
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800 group-hover:text-[#461D77]">Google Chrome</span>
                      <Copy size={14} className="text-slate-400 group-hover:text-[#461D77]" />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Copiar enlace listo para Chrome</p>
                  </div>
                </button>
              )}

              {/* Microsoft Edge option */}
              <a
                href={edgeHref}
                target={isCurrentEdge ? '_blank' : undefined}
                rel={isCurrentEdge ? 'noopener noreferrer' : undefined}
                onClick={() => {
                  if (!isCurrentEdge) {
                    copyGmailLink();
                  }
                  setTimeout(onClose, 250);
                }}
                className="group flex flex-col justify-between p-4 rounded-2xl border-2 border-slate-200 hover:border-[#0078D4] bg-white hover:bg-sky-50/50 transition-all cursor-pointer text-left"
              >
                <div className="flex items-center justify-between w-full mb-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/80 flex items-center justify-center text-[#0078D4]">
                    <Globe size={20} />
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                      isCurrentEdge
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-sky-700 bg-sky-50 border-sky-200'
                    }`}
                  >
                    {isCurrentEdge ? 'Navegador actual' : 'Abrir en Edge'}
                  </span>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-800 group-hover:text-[#0078D4]">Microsoft Edge</span>
                    <ExternalLink size={14} className="text-slate-400 group-hover:text-[#0078D4]" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isCurrentEdge ? 'Abrir nueva pestaña en Edge' : 'Lanzar ventana de Edge'}
                  </p>
                </div>
              </a>
            </div>
          </div>

          {chromeFallbackNotice && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="leading-relaxed">
                  Estás navegando desde otro navegador y por seguridad del sistema no es posible abrir Chrome automáticamente desde aquí.{' '}
                  <strong>El enlace de Gmail ya fue copiado al portapapeles</strong> para que lo pegues directamente en Chrome.
                </p>
                <a
                  href={gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 font-bold text-[#461D77] hover:underline"
                >
                  Abrir aquí en el navegador actual <ExternalLink size={12} />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={copyGmailLink}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} className="text-slate-500" />}
            <span>{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};

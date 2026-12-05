import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  Plus,
  Trash2,
  RotateCcw,
  Download,
  FileSpreadsheet,
  Copy,
  Check,
  Undo2,
  AlertTriangle
} from 'lucide-react';
import { NovandinoLogo } from './BrandLogo';
import { ExportDownloadButton } from './ExportDownloadButton';
import { GmailSendButton } from './GmailSendButton';
import { GmailBrowserModal } from './GmailBrowserModal';
import { formatNumberWithDecimals } from '../utils/dataProcessor';

declare const html2canvas: any;

export interface ProyeccionRow {
  id: string;
  producto: string;
  destino: string;
  factorTasa: number;
  factorReal: number;
  eqProg: number;
  eqReal: number;
}

export interface ProyeccionSection {
  id: string;
  name: string;
  rows: ProyeccionRow[];
}

export interface ProyeccionState {
  title: string;
  turno: string;
  fecha: string;
  sections: ProyeccionSection[];
}

interface UndoSnapshot {
  message: string;
  state: ProyeccionState;
}

interface ProyeccionModuleProps {
  onBack: () => void;
}

const STORAGE_KEY = 'sda_proyeccion_despacho_v1';

const createId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export const getDefaultProyeccionState = (): ProyeccionState => ({
  title: 'PROYECCIÓN DESPACHO',
  turno: 'Turno "A"',
  fecha: '03-12-2026',
  sections: [
    {
      id: 'sec-mop-1',
      name: 'MOP-I',
      rows: [
        {
          id: 'row-slit',
          producto: 'SLIT',
          destino: 'P de Litio',
          factorTasa: 28.5,
          factorReal: 28.5,
          eqProg: 105,
          eqReal: 12,
        },
        {
          id: 'row-mop-h-al',
          producto: 'MOP H AL',
          destino: 'Pta. Prilado',
          factorTasa: 29.2,
          factorReal: 29.3,
          eqProg: 10,
          eqReal: 0,
        },
        {
          id: 'row-mop-h-bl',
          producto: 'MOP H BL',
          destino: 'Pta. Prilado',
          factorTasa: 29.2,
          factorReal: 29.3,
          eqProg: 20,
          eqReal: 0,
        },
        {
          id: 'row-silvinita',
          producto: 'SILVINITA',
          destino: 'Cs',
          factorTasa: 29.2,
          factorReal: 29.3,
          eqProg: 10,
          eqReal: 0,
        },
        {
          id: 'row-costra-b39',
          producto: 'COSTRA',
          destino: 'B39',
          factorTasa: 28,
          factorReal: 29.3,
          eqProg: 3,
          eqReal: 0,
        },
        {
          id: 'row-bischofita-clb',
          producto: 'BISCHOFITA',
          destino: 'CLB',
          factorTasa: 28,
          factorReal: 29.3,
          eqProg: 3,
          eqReal: 0,
        },
        {
          id: 'row-bischofita-me',
          producto: 'BISCHOFITA',
          destino: 'Ma. Elena',
          factorTasa: 28,
          factorReal: 29.3,
          eqProg: 3,
          eqReal: 0,
        },
        {
          id: 'row-bischofita-cucuter',
          producto: 'BISCHOFITA',
          destino: 'Com. Cucuter',
          factorTasa: 28,
          factorReal: 29.3,
          eqProg: 3,
          eqReal: 0,
        },
        {
          id: 'row-bischofita-catarpe',
          producto: 'BISCHOFITA',
          destino: 'Com. Catarpe',
          factorTasa: 28,
          factorReal: 29.3,
          eqProg: 1,
          eqReal: 0,
        },
        {
          id: 'row-mop-70-mejillones',
          producto: 'MOP 70',
          destino: 'Mejillones',
          factorTasa: 29.2,
          factorReal: 29.3,
          eqProg: 37,
          eqReal: 0,
        },
      ],
    },
    {
      id: 'sec-mop-2',
      name: 'MOP-II',
      rows: [
        {
          id: 'row-lsi-pang',
          producto: 'LSI',
          destino: 'PANG',
          factorTasa: 28,
          factorReal: 29.3,
          eqProg: 24,
          eqReal: 0,
        },
      ],
    },
  ],
});

const computeRowMetrics = (row: ProyeccionRow) => {
  const eqProg = Number(row.eqProg) || 0;
  const eqReal = Number(row.eqReal) || 0;
  const factorTasa = Number(row.factorTasa) || 0;
  const factorReal = Number(row.factorReal) || 0;

  const tasaDia = Math.round(eqProg * factorTasa);
  const tonRealDia = Math.round(eqReal * factorReal);
  const eqXLlegar = eqProg - eqReal;
  const porDespachar = Math.round(eqXLlegar * factorTasa);

  return { tasaDia, tonRealDia, eqXLlegar, porDespachar };
};

const computeRowsTotals = (rows: ProyeccionRow[]) => {
  return rows.reduce(
    (acc, row) => {
      const m = computeRowMetrics(row);
      return {
        tasaDia: acc.tasaDia + m.tasaDia,
        eqProg: acc.eqProg + (Number(row.eqProg) || 0),
        tonRealDia: acc.tonRealDia + m.tonRealDia,
        eqReal: acc.eqReal + (Number(row.eqReal) || 0),
        porDespachar: acc.porDespachar + m.porDespachar,
        eqXLlegar: acc.eqXLlegar + m.eqXLlegar,
      };
    },
    { tasaDia: 0, eqProg: 0, tonRealDia: 0, eqReal: 0, porDespachar: 0, eqXLlegar: 0 }
  );
};

export const ProyeccionModule: React.FC<ProyeccionModuleProps> = ({ onBack }) => {
  const [state, setState] = useState<ProyeccionState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.sections)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Error reading Proyeccion state from localStorage:', err);
    }
    return getDefaultProyeccionState();
  });

  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [isExportingPNG, setIsExportingPNG] = useState(false);
  const [isCapturingPNG, setIsCapturingPNG] = useState(false);
  const [isGmailModalOpen, setIsGmailModalOpen] = useState(false);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist changes automatically in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Error saving Proyeccion state to localStorage:', err);
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const pushUndo = (message: string, previousState: ProyeccionState) => {
    setUndoSnapshot({ message, state: previousState });
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => {
      setUndoSnapshot(null);
    }, 8000);
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    setState(undoSnapshot.state);
    setUndoSnapshot(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  // Totals across all sections
  const grandTotals = useMemo(() => {
    const allRows = state.sections.flatMap(sec => sec.rows);
    return computeRowsTotals(allRows);
  }, [state.sections]);

  const globalCompliancePct = useMemo(() => {
    if (grandTotals.eqProg <= 0) return 0;
    return (grandTotals.eqReal / grandTotals.eqProg) * 100;
  }, [grandTotals]);

  // Row & Section mutations
  const handleUpdateRow = (
    sectionId: string,
    rowId: string,
    field: keyof ProyeccionRow,
    rawValue: string
  ) => {
    setState(prev => ({
      ...prev,
      sections: prev.sections.map(sec => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          rows: sec.rows.map(row => {
            if (row.id !== rowId) return row;
            if (field === 'producto' || field === 'destino') {
              return { ...row, [field]: rawValue };
            }
            const parsedNum = rawValue === '' ? 0 : parseFloat(rawValue);
            return {
              ...row,
              [field]: Number.isNaN(parsedNum) ? 0 : parsedNum,
            };
          }),
        };
      }),
    }));
  };

  const handleAddRow = (sectionId: string) => {
    const newRow: ProyeccionRow = {
      id: createId('row'),
      producto: 'NUEVO PRODUCTO',
      destino: 'Destino',
      factorTasa: 29.2,
      factorReal: 29.3,
      eqProg: 0,
      eqReal: 0,
    };

    setState(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId ? { ...sec, rows: [...sec.rows, newRow] } : sec
      ),
    }));
  };

  const handleDeleteRow = (sectionId: string, rowId: string, productLabel: string) => {
    pushUndo(
      `Fila "${productLabel || 'Sin nombre'}" eliminada`,
      JSON.parse(JSON.stringify(state))
    );
    setState(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId
          ? { ...sec, rows: sec.rows.filter(r => r.id !== rowId) }
          : sec
      ),
    }));
  };

  const handleRenameSection = (sectionId: string, name: string) => {
    setState(prev => ({
      ...prev,
      sections: prev.sections.map(sec =>
        sec.id === sectionId ? { ...sec, name } : sec
      ),
    }));
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newSectionName.trim() || `SECCIÓN ${state.sections.length + 1}`;
    const newSec: ProyeccionSection = {
      id: createId('sec'),
      name: cleanName.toUpperCase(),
      rows: [
        {
          id: createId('row'),
          producto: 'NUEVO PRODUCTO',
          destino: 'Destino',
          factorTasa: 29.2,
          factorReal: 29.3,
          eqProg: 0,
          eqReal: 0,
        },
      ],
    };
    setState(prev => ({ ...prev, sections: [...prev.sections, newSec] }));
    setNewSectionName('');
    setIsAddingSection(false);
  };

  const handleDeleteSection = (sectionId: string, sectionName: string) => {
    if (state.sections.length <= 1) return;
    pushUndo(
      `Sección "${sectionName}" eliminada`,
      JSON.parse(JSON.stringify(state))
    );
    setState(prev => ({
      ...prev,
      sections: prev.sections.filter(sec => sec.id !== sectionId),
    }));
  };

  const handleResetDefaults = () => {
    pushUndo(
      'Se restablecieron los datos originales',
      JSON.parse(JSON.stringify(state))
    );
    setState(getDefaultProyeccionState());
    setConfirmResetOpen(false);
  };

  // Export CSV (UTF-8 BOM)
  const handleExportCSV = () => {
    const lines: string[] = [];
    const escapeCSV = (val: string | number) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    lines.push([escapeCSV(state.title), escapeCSV(state.turno), escapeCSV(state.fecha)].join(';'));
    lines.push('');
    lines.push([
      'Sección',
      'Producto',
      'Destino',
      'Factor Tasa (T/Eq)',
      'Tasa/Día (Ton)',
      'Eq. Programados',
      'Ton Real/Día',
      'Eq. Real/Día',
      'Por Despachar (Ton)',
      'Eq x Llegar',
    ].map(escapeCSV).join(';'));

    state.sections.forEach(sec => {
      sec.rows.forEach(row => {
        const m = computeRowMetrics(row);
        lines.push([
          sec.name,
          row.producto,
          row.destino,
          row.factorTasa,
          Math.round(m.tasaDia),
          row.eqProg,
          Math.round(m.tonRealDia),
          row.eqReal,
          Math.round(m.porDespachar),
          m.eqXLlegar,
        ].map(escapeCSV).join(';'));
      });
      const sub = computeRowsTotals(sec.rows);
      lines.push([
        `Subtotal ${sec.name}`,
        '',
        '',
        '',
        Math.round(sub.tasaDia),
        sub.eqProg,
        Math.round(sub.tonRealDia),
        sub.eqReal,
        Math.round(sub.porDespachar),
        sub.eqXLlegar,
      ].map(escapeCSV).join(';'));
    });

    lines.push([
      'TOTAL GENERAL',
      '',
      '',
      '',
      Math.round(grandTotals.tasaDia),
      grandTotals.eqProg,
      Math.round(grandTotals.tonRealDia),
      grandTotals.eqReal,
      Math.round(grandTotals.porDespachar),
      grandTotals.eqXLlegar,
    ].map(escapeCSV).join(';'));

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Proyeccion_Despacho_${state.fecha.replace(/[^0-9a-zA-Z-_]/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export Excel (.xlsx)
  const handleExportExcel = () => {
    const aoa: (string | number)[][] = [
      [state.title, state.turno, state.fecha],
      [],
      [
        'Sección',
        'Producto',
        'Destino',
        'Factor Tasa',
        'Tasa/Día',
        'Eq. Programados',
        'Ton Real/Día',
        'Eq. Real/Día',
        'Por Despachar',
        'Eq x Llegar',
      ],
    ];

    state.sections.forEach(sec => {
      sec.rows.forEach(row => {
        const m = computeRowMetrics(row);
        aoa.push([
          sec.name,
          row.producto,
          row.destino,
          row.factorTasa,
          Math.round(m.tasaDia),
          row.eqProg,
          Math.round(m.tonRealDia),
          row.eqReal,
          Math.round(m.porDespachar),
          m.eqXLlegar,
        ]);
      });
      const sub = computeRowsTotals(sec.rows);
      aoa.push([
        `TOTAL ${sec.name}`,
        '',
        '',
        '',
        Math.round(sub.tasaDia),
        sub.eqProg,
        Math.round(sub.tonRealDia),
        sub.eqReal,
        Math.round(sub.porDespachar),
        sub.eqXLlegar,
      ]);
    });

    aoa.push([
      'TOTAL GENERAL',
      '',
      '',
      '',
      Math.round(grandTotals.tasaDia),
      grandTotals.eqProg,
      Math.round(grandTotals.tonRealDia),
      grandTotals.eqReal,
      Math.round(grandTotals.porDespachar),
      grandTotals.eqXLlegar,
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 14 },
      { wch: 16 },
      { wch: 18 },
      { wch: 12 },
      { wch: 13 },
      { wch: 15 },
      { wch: 14 },
      { wch: 13 },
      { wch: 15 },
      { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Proyección');
    XLSX.writeFile(wb, `Proyeccion_Despacho_${state.fecha.replace(/[^0-9a-zA-Z-_]/g, '-')}.xlsx`);
  };

  // Copy concise operational summary
  const handleCopySummary = async () => {
    const lines: string[] = [];
    lines.push(`*${state.title}* | ${state.turno} | Fecha: ${state.fecha}`);
    lines.push('----------------------------------------');

    state.sections.forEach(sec => {
      const sub = computeRowsTotals(sec.rows);
      lines.push(`\n[${sec.name}] (Prog: ${sub.eqProg} EQ | Real: ${sub.eqReal} EQ | Por Llegar: ${sub.eqXLlegar} EQ)`);
      sec.rows.forEach(row => {
        const m = computeRowMetrics(row);
        lines.push(
          `• ${row.producto} (${row.destino}): Prog ${row.eqProg} EQ (${formatNumberWithDecimals(m.tasaDia, 0)} t) | Real ${row.eqReal} EQ (${formatNumberWithDecimals(m.tonRealDia, 0)} t) | Faltan ${m.eqXLlegar} EQ (${formatNumberWithDecimals(m.porDespachar, 0)} t)`
        );
      });
    });

    lines.push('\n----------------------------------------');
    lines.push(
      `TOTAL GENERAL: Prog ${grandTotals.eqProg} EQ (${formatNumberWithDecimals(grandTotals.tasaDia, 0)} t) | Real ${grandTotals.eqReal} EQ (${formatNumberWithDecimals(grandTotals.tonRealDia, 0)} t) | Eq x Llegar: ${grandTotals.eqXLlegar} EQ | Por Despachar: ${formatNumberWithDecimals(grandTotals.porDespachar, 0)} t`
    );

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  };

  // High-resolution PNG export of the entire projection
  const handleExportPNG = async () => {
    if (isExportingPNG) return;
    setIsExportingPNG(true);
    setIsCapturingPNG(true);

    try {
      await new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const element = document.getElementById('proyeccion-capture-area');
      if (!element) throw new Error('Elemento de captura no encontrado');

      const captureWidth = Math.max(element.scrollWidth, element.offsetWidth, 1180);
      const canvas = await html2canvas(element, {
        scale: 3,
        useCORS: true,
        backgroundColor: '#FAF8F5',
        logging: false,
        windowWidth: captureWidth + 48,
      });

      const link = document.createElement('a');
      const safeDate = state.fecha.replace(/[^0-9a-zA-Z-_]/g, '-');
      link.download = `Proyeccion_Despacho_${safeDate}.png`;
      link.href = canvas.toDataURL('image/png', 1.0);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Error al generar imagen PNG de la proyección:', err);
      throw err;
    } finally {
      setIsCapturingPNG(false);
      setIsExportingPNG(false);
    }
  };

  // Direct Gmail compose URL and metadata matching operational reports
  const gmailComposeData = useMemo(() => {
    const subject = `${state.title} - ${state.turno} - ${state.fecha}`;
    const to =
      'MaquinariaOperacionesPlanta@novandino.com, LaboratorioPropiedadesFisicasSalar@novandino.com, procesosplantassecas@novandino.com, ProgramacionMaquinariaSalar@sqm.com, Srecursoskcl@excon.cl, Srecursosop@excon.cl';
    const cc =
      'psepulveda@excon.cl, Despacho.Salar@sqm.com, bcastillo@excon.cl, Garitas.Salar@sqm.com, edgardo.meza@novandino.com, SupervisoresSecadoSLI@novandino.com, jsilva@excon.cl, hugo.morgado@novandino.com, JefeTurnoSopCompactado@novandino.com, SupTransporteCS@sqm.com, franco.nunez@novandino.com, jsilvao@excon.cl, henry.cisternas@novandino.com, Servicio.Transporte.Litio@sqm.com, rsanchez@excon.cl, jhenriquez@excon.cl, tomislav.cvitanic@novandino.com, claudio.siniga@novandino.com';

    const body =
      `Estimados, buen día.\n\n` +
      `Junto con saludar, comparto con ustedes la Proyección de Despacho correspondiente a ${state.turno} (${state.fecha}).\n` +
      `A continuación, se presenta la visualización del cuadro de proyección:\n\n` +
      `[Pegar Imagen PNG de la Proyección Aquí (Ctrl+V)]\n\n` +
      `Resumen Total General:\n` +
      `• Tasa/Día Total: ${formatNumberWithDecimals(grandTotals.tasaDia, 0)} Ton\n` +
      `• Eq. Programados: ${grandTotals.eqProg} EQ\n` +
      `• Ton Real/Día: ${formatNumberWithDecimals(grandTotals.tonRealDia, 0)} Ton\n` +
      `• Eq. Real/Día: ${grandTotals.eqReal} EQ\n` +
      `• Por Despachar: ${formatNumberWithDecimals(grandTotals.porDespachar, 0)} Ton\n` +
      `• Eq x Llegar: ${grandTotals.eqXLlegar} EQ\n\n` +
      `Como siempre agradeceré contar con cargador y operador en cada punto de carguío, según sea solicitud de supervisor de despacho. Proyección puede sufrir modificaciones luego de reunión de inicio en terreno.\n\n` +
      `Atentamente,`;

    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&cc=${encodeURIComponent(cc)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { url, subject, to, cc };
  }, [state.title, state.turno, state.fecha, grandTotals]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#FAF8F5] via-[#ECEAF0] to-[#E5E5ED] pb-16 print:bg-white print:pb-0">
      <div className="max-w-[102rem] mx-auto px-4 sm:px-6 pt-6 space-y-6 print:max-w-none print:px-2 print:pt-0 print:space-y-4">
        {/* Top Navigation & Utility Bar */}
        <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white/85 backdrop-blur-md border border-slate-200/80 rounded-2xl px-5 py-4 shadow-xs">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-black text-slate-700 uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Volver al Menú</span>
            </button>
            <div className="hidden sm:block h-6 w-px bg-slate-200" />
            <div className="hidden sm:block">
              <NovandinoLogo className="h-7 w-auto" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-[#461D77]/10 text-[#461D77]">
              Módulo SdA · Proyección
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F3EEF8] border border-[#461D77]/30 text-[#461D77] rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              {copiedSummary ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copiedSummary ? 'Resumen Copiado' : 'Copiar Resumen'}</span>
            </button>

            <ExportDownloadButton
              type="png"
              onClick={handleExportPNG}
              isLoading={isExportingPNG}
              defaultLabel="Descargar PNG"
              className="!w-auto rounded-xl"
            />

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-[#3FAA88] hover:bg-[#359374] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
            >
              <FileSpreadsheet size={14} />
              <span>Excel</span>
            </button>

            <GmailSendButton
              onClick={() => setIsGmailModalOpen(true)}
              autoreset={1800}
              className="!w-auto rounded-xl"
            />

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Restablecer</span>
            </button>
          </div>
        </div>

        {/* High-Resolution Capture Wrapper */}
        <div
          id="proyeccion-capture-area"
          className={isCapturingPNG ? 'space-y-6 p-4 bg-[#FAF8F5] min-w-[1180px]' : 'space-y-6 print:space-y-4'}
        >
        {/* Editable Report Header + KPI Summary */}
        <section className="bg-white rounded-[2rem] border border-slate-200/80 shadow-sm overflow-hidden print:rounded-2xl print:shadow-none">
          <div className="bg-gradient-to-r from-[#461D77] via-[#592A91] to-[#7177EC] px-6 py-6 text-white print:px-5 print:py-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 print:!flex print:!flex-row print:items-center">
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-purple-200">
                  Planificación Diaria de Despacho · Salar de Atacama
                </p>
                <div className="max-w-2xl">
                  {isCapturingPNG ? (
                    <h1 className="text-3xl sm:text-4xl font-black tracking-tight uppercase text-white py-1">
                      {state.title}
                    </h1>
                  ) : (
                    <input
                      type="text"
                      value={state.title}
                      onChange={(e) => setState(prev => ({ ...prev, title: e.target.value }))}
                      aria-label="Título del reporte"
                      className="w-full bg-white/10 hover:bg-white/15 focus:bg-white/20 border border-white/15 focus:border-white/50 rounded-xl px-3.5 py-2 text-3xl sm:text-4xl font-black tracking-tight uppercase text-white placeholder-white/50 outline-none transition-colors print:bg-transparent print:border-transparent print:px-0"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {/* Logo Novandino before Turno & Fecha cards */}
                <div className="bg-white/95 rounded-xl px-3.5 py-2 flex items-center justify-center shadow-sm">
                  <NovandinoLogo className="h-10 w-auto" variant="small" />
                </div>

                <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-2.5 flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-widest text-purple-200">Turno</span>
                  {isCapturingPNG ? (
                    <span className="text-lg sm:text-xl font-black text-white">{state.turno}</span>
                  ) : (
                    <input
                      type="text"
                      value={state.turno}
                      onChange={(e) => setState(prev => ({ ...prev, turno: e.target.value }))}
                      aria-label="Turno"
                      className="w-32 bg-transparent text-lg sm:text-xl font-black text-white outline-none border-b border-transparent focus:border-white/60"
                    />
                  )}
                </div>

                <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-2.5 flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-widest text-purple-200">Fecha</span>
                  {isCapturingPNG ? (
                    <span className="text-lg sm:text-xl font-black text-white tabular-nums">{state.fecha}</span>
                  ) : (
                    <input
                      type="text"
                      value={state.fecha}
                      onChange={(e) => setState(prev => ({ ...prev, fecha: e.target.value }))}
                      aria-label="Fecha"
                      placeholder="DD-MM-AAAA"
                      className="w-32 bg-transparent text-lg sm:text-xl font-black text-white outline-none border-b border-transparent focus:border-white/60 tabular-nums"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Executive KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 bg-white print:!grid print:!grid-cols-7">
            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Tasa/Día Total
              </p>
              <p className="text-2xl sm:text-3xl font-black text-slate-800 tabular-nums">
                {formatNumberWithDecimals(grandTotals.tasaDia, 0)} <span className="text-sm font-bold text-slate-400">Ton</span>
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Eq. Programados
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#461D77] tabular-nums">
                {grandTotals.eqProg} <span className="text-sm font-bold text-slate-400">EQ</span>
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Ton Real/Día
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#15803D] tabular-nums">
                {formatNumberWithDecimals(grandTotals.tonRealDia, 0)} <span className="text-sm font-bold text-slate-400">Ton</span>
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Eq. Real/Día
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#15803D] tabular-nums">
                {grandTotals.eqReal} <span className="text-sm font-bold text-slate-400">EQ</span>
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Por Despachar
              </p>
              <p className="text-2xl sm:text-3xl font-black text-amber-700 tabular-nums">
                {formatNumberWithDecimals(grandTotals.porDespachar, 0)} <span className="text-sm font-bold text-slate-400">Ton</span>
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Eq x Llegar
              </p>
              <p className="text-2xl sm:text-3xl font-black text-slate-800 tabular-nums">
                {grandTotals.eqXLlegar} <span className="text-sm font-bold text-slate-400">EQ</span>
              </p>
            </div>

            <div className="p-4 space-y-1">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-slate-600">
                Cumplimiento
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#461D77] tabular-nums">
                {globalCompliancePct.toFixed(1)}<span className="text-sm font-bold text-slate-400">%</span>
              </p>
            </div>
          </div>
        </section>

        {/* Quick Undo Banner */}
        {!isCapturingPNG && undoSnapshot && (
          <div className="no-print bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-lg flex items-center justify-between gap-4">
            <span className="text-xs font-bold">{undoSnapshot.message}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#4FD1C5] hover:bg-[#3cbdb1] text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Undo2 size={13} />
              <span>Deshacer</span>
            </button>
          </div>
        )}

        {/* Section Cards */}
        <div className="space-y-6">
          {state.sections.map((section) => {
            const sectionTotals = computeRowsTotals(section.rows);
            const sectionPct =
              sectionTotals.eqProg > 0
                ? (sectionTotals.eqReal / sectionTotals.eqProg) * 100
                : 0;

            return (
              <section
                key={section.id}
                className="bg-white rounded-[1.75rem] border border-slate-200/80 shadow-sm overflow-hidden print:rounded-2xl print:shadow-none print:break-inside-avoid"
              >
                {/* Section Header */}
                <div className="bg-slate-50/90 border-b border-slate-200/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:!flex print:!flex-row print:items-center">
                  <div className="flex items-center gap-3">
                    <div className="w-2.5 h-7 rounded-full bg-[#461D77]" />
                    {isCapturingPNG ? (
                      <span className="px-2 py-1 text-xl sm:text-2xl font-black text-slate-800 uppercase tracking-tight">
                        {section.name}
                      </span>
                    ) : (
                      <input
                        type="text"
                        value={section.name}
                        onChange={(e) => handleRenameSection(section.id, e.target.value)}
                        aria-label={`Nombre de sección ${section.name}`}
                        className="bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#461D77] rounded-lg px-2 py-1 text-xl sm:text-2xl font-black text-slate-800 uppercase tracking-tight outline-none transition-colors w-52 print:w-auto"
                      />
                    )}
                    <span className="text-xs sm:text-sm font-black uppercase tracking-wider px-3.5 py-1 rounded-full bg-[#461D77]/10 text-[#461D77] tabular-nums">
                      {section.rows.length} {section.rows.length === 1 ? 'producto' : 'productos'} &bull; Avance {sectionPct.toFixed(1)}%
                    </span>
                  </div>

                  {!isCapturingPNG && (
                    <div className="no-print flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddRow(section.id)}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-[#461D77] hover:bg-[#36155E] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
                      >
                        <Plus size={14} />
                        <span>Agregar fila</span>
                      </button>

                      {state.sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSection(section.id, section.name)}
                          title="Eliminar sección"
                          className="p-2 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-400 hover:text-rose-600 rounded-xl transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Responsive Interactive Table */}
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full text-left border-collapse min-w-[1060px] print:min-w-0">
                    <thead>
                      <tr className="bg-slate-100/80 border-b border-slate-200 text-sm font-black uppercase tracking-wider text-slate-700">
                        <th className={`py-4 px-4 ${isCapturingPNG ? 'w-[21%]' : 'w-[16%]'}`}>Producto</th>
                        <th className={`py-4 px-4 ${isCapturingPNG ? 'w-[20%]' : 'w-[16%]'}`}>Destino</th>
                        {!isCapturingPNG && (
                          <th className="py-4 px-2.5 text-center w-[9%]" title="Factor Ton/Eq usado para Tasa/Día y Por Despachar">
                            F. Tasa (T/Eq)
                          </th>
                        )}
                        <th className="py-4 px-3 text-right w-[10%]">Tasa/Día</th>
                        <th className="py-4 px-3 text-right w-[10%]">Eq. Prog.</th>
                        <th className="py-4 px-3 text-right w-[10%]">Ton Real/Día</th>
                        <th className="py-4 px-3 text-right w-[10%]">Eq. Real/Día</th>
                        <th className="py-4 px-3 text-right w-[10%]">Por Despachar</th>
                        <th className="py-4 px-3 text-right w-[9%]">Eq x Llegar</th>
                        {!isCapturingPNG && (
                          <th className="py-4 px-3 text-center w-[52px] print:hidden">Acción</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-lg">
                      {section.rows.length === 0 ? (
                        <tr>
                          <td colSpan={isCapturingPNG ? 8 : 10} className="py-8 text-center text-slate-400 font-medium text-base">
                            No hay filas en esta sección. Haz clic en <strong>+ Agregar fila</strong> para añadir un producto.
                          </td>
                        </tr>
                      ) : (
                        section.rows.map((row) => {
                          const m = computeRowMetrics(row);
                          const isCompleted = row.eqProg > 0 && m.eqXLlegar <= 0;

                          return (
                            <tr
                              key={row.id}
                              className="hover:bg-[#FAF8F5] transition-colors group"
                            >
                              {/* Producto */}
                              <td className="py-3 px-3">
                                {isCapturingPNG ? (
                                  <span className="block px-2.5 py-1.5 text-lg font-black text-slate-800 uppercase">
                                    {row.producto}
                                  </span>
                                ) : (
                                  <input
                                    type="text"
                                    value={row.producto}
                                    onChange={(e) =>
                                      handleUpdateRow(section.id, row.id, 'producto', e.target.value)
                                    }
                                    className="w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#461D77] rounded-lg px-2.5 py-1.5 text-lg font-black text-slate-800 uppercase outline-none transition-colors"
                                  />
                                )}
                              </td>

                              {/* Destino */}
                              <td className="py-3 px-3">
                                {isCapturingPNG ? (
                                  <span className="block px-2.5 py-1.5 text-lg font-bold text-slate-700">
                                    {row.destino}
                                  </span>
                                ) : (
                                  <input
                                    type="text"
                                    value={row.destino}
                                    onChange={(e) =>
                                      handleUpdateRow(section.id, row.id, 'destino', e.target.value)
                                    }
                                    className="w-full bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#461D77] rounded-lg px-2.5 py-1.5 text-lg font-bold text-slate-700 outline-none transition-colors"
                                  />
                                )}
                              </td>

                              {/* Factor Tasa */}
                              {!isCapturingPNG && (
                                <td className="py-3 px-2">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={row.factorTasa}
                                    onChange={(e) =>
                                      handleUpdateRow(section.id, row.id, 'factorTasa', e.target.value)
                                    }
                                    className="w-full text-center bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200/80 focus:border-[#461D77] rounded-lg px-1.5 py-1.5 text-base font-bold text-slate-700 tabular-nums outline-none transition-colors"
                                  />
                                </td>
                              )}

                              {/* Tasa/Día (Calculated) */}
                              <td className="py-3.5 px-3 text-right text-xl font-black text-slate-800 tabular-nums whitespace-nowrap">
                                {formatNumberWithDecimals(m.tasaDia, 0)}
                              </td>

                              {/* Eq. Programados (Editable) */}
                              <td className="py-3 px-2">
                                {isCapturingPNG ? (
                                  <span className="block text-right px-2.5 py-1.5 text-xl font-black text-[#461D77] tabular-nums whitespace-nowrap">
                                    {row.eqProg}
                                  </span>
                                ) : (
                                  <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={row.eqProg}
                                    onChange={(e) =>
                                      handleUpdateRow(section.id, row.id, 'eqProg', e.target.value)
                                    }
                                    className="w-full text-right bg-purple-50/60 hover:bg-white focus:bg-white border border-[#461D77]/20 focus:border-[#461D77] rounded-lg px-2.5 py-1.5 text-xl font-black text-[#461D77] tabular-nums outline-none transition-colors"
                                  />
                                )}
                              </td>

                              {/* Ton Real/Día (Calculated) */}
                              <td className="py-3.5 px-3 text-right text-xl font-black text-emerald-700 tabular-nums whitespace-nowrap">
                                {formatNumberWithDecimals(m.tonRealDia, 0)}
                              </td>

                              {/* Eq. Real/Día (Editable) */}
                              <td className="py-3 px-2">
                                {isCapturingPNG ? (
                                  <span className="block text-right px-2.5 py-1.5 text-xl font-black text-emerald-700 tabular-nums whitespace-nowrap">
                                    {row.eqReal}
                                  </span>
                                ) : (
                                  <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={row.eqReal}
                                    onChange={(e) =>
                                      handleUpdateRow(section.id, row.id, 'eqReal', e.target.value)
                                    }
                                    className="w-full text-right bg-emerald-50/60 hover:bg-white focus:bg-white border border-emerald-500/25 focus:border-emerald-600 rounded-lg px-2.5 py-1.5 text-xl font-black text-emerald-700 tabular-nums outline-none transition-colors"
                                  />
                                )}
                              </td>

                              {/* Por Despachar (Calculated) */}
                              <td className="py-3.5 px-3 text-right text-xl font-black text-amber-700 tabular-nums whitespace-nowrap">
                                {formatNumberWithDecimals(m.porDespachar, 0)}
                              </td>

                              {/* Eq x Llegar (Calculated) */}
                              <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                                <span
                                  className={`inline-block min-w-[3rem] text-center px-2.5 py-1 rounded-md text-xl font-black ${
                                    isCompleted
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : m.eqXLlegar < 0
                                      ? 'bg-sky-50 text-sky-700'
                                      : 'bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {m.eqXLlegar}
                                </span>
                              </td>

                              {/* Delete Row */}
                              {!isCapturingPNG && (
                                <td className="py-3 px-3 text-center print:hidden">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRow(section.id, row.id, row.producto)}
                                    title="Eliminar fila"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100/90 border-t-2 border-slate-200 text-xl font-black text-slate-800">
                        <td colSpan={isCapturingPNG ? 2 : 3} className="py-4 px-4 uppercase tracking-wider text-base sm:text-lg text-[#461D77]">
                          Total {section.name}
                        </td>
                        <td className="py-4 px-3 text-right tabular-nums whitespace-nowrap">
                          {formatNumberWithDecimals(sectionTotals.tasaDia, 0)}
                        </td>
                        <td className="py-4 px-3 text-right tabular-nums text-[#461D77] whitespace-nowrap">
                          {sectionTotals.eqProg}
                        </td>
                        <td className="py-4 px-3 text-right tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatNumberWithDecimals(sectionTotals.tonRealDia, 0)}
                        </td>
                        <td className="py-4 px-3 text-right tabular-nums text-emerald-700 whitespace-nowrap">
                          {sectionTotals.eqReal}
                        </td>
                        <td className="py-4 px-3 text-right tabular-nums text-amber-700 whitespace-nowrap">
                          {formatNumberWithDecimals(sectionTotals.porDespachar, 0)}
                        </td>
                        <td className="py-4 px-3 text-right tabular-nums whitespace-nowrap">
                          {sectionTotals.eqXLlegar}
                        </td>
                        {!isCapturingPNG && <td className="print:hidden" />}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            );
          })}
        </div>

        {/* Grand Total Table Summary */}
          <div className="bg-gradient-to-r from-[#1e1b4b] via-[#311042] to-[#461D77] rounded-[1.75rem] shadow-lg border border-white/10 overflow-x-auto text-white print:overflow-visible print:rounded-2xl print:shadow-none print:break-inside-avoid">
            <table className="w-full text-left border-collapse min-w-[1060px] print:min-w-0">
              <tbody>
                <tr className="text-2xl font-black">
                  <td className="py-5 px-5 w-[41%] uppercase tracking-widest text-lg sm:text-xl">
                    TOTAL GENERAL PROYECCIÓN
                  </td>
                  <td className="py-5 px-3 text-right w-[10%] tabular-nums whitespace-nowrap">
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-200">Tasa/Día</span>
                    {formatNumberWithDecimals(grandTotals.tasaDia, 0)}
                  </td>
                  <td className="py-5 px-3 text-right w-[10%] tabular-nums text-[#4FD1C5] whitespace-nowrap">
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-200">Eq. Prog.</span>
                    {grandTotals.eqProg}
                  </td>
                  <td className="py-5 px-3 text-right w-[10%] tabular-nums text-emerald-300 whitespace-nowrap">
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-200">Ton Real</span>
                    {formatNumberWithDecimals(grandTotals.tonRealDia, 0)}
                  </td>
                  <td className="py-5 px-3 text-right w-[10%] tabular-nums text-emerald-300 whitespace-nowrap">
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-200">Eq. Real</span>
                    {grandTotals.eqReal}
                  </td>
                  <td className="py-5 px-3 text-right w-[10%] tabular-nums text-amber-300 whitespace-nowrap">
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-200">Por Despachar</span>
                    {formatNumberWithDecimals(grandTotals.porDespachar, 0)}
                  </td>
                  <td className="py-5 px-3 text-right w-[9%] tabular-nums whitespace-nowrap">
                    <span className="block text-xs font-bold uppercase tracking-wider text-purple-200">Eq x Llegar</span>
                    {grandTotals.eqXLlegar}
                  </td>
                  {!isCapturingPNG && <td className="w-[52px] print:hidden" />}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        {/* End High-Resolution Capture Wrapper */}

        {/* Add Section Controls */}
        {!isCapturingPNG && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            {isAddingSection ? (
              <form onSubmit={handleAddSection} className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
                <input
                  type="text"
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  placeholder="Ej. MOP-III"
                  autoFocus
                  className="px-3 py-1.5 text-xs font-bold uppercase text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#461D77]"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#461D77] hover:bg-[#36155E] text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Crear Sección
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingSection(false);
                    setNewSectionName('');
                  }}
                  className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingSection(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F3EEF8] border border-dashed border-[#461D77]/40 text-[#461D77] rounded-2xl text-xs font-black uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
              >
                <Plus size={15} />
                <span>Agregar nueva sección</span>
              </button>
            )}

            <span className="text-[11px] font-medium text-slate-400">
              Todos los cambios se guardan automáticamente en este navegador.
            </span>
          </div>
        )}
      </div>

      <GmailBrowserModal
        isOpen={isGmailModalOpen}
        onClose={() => setIsGmailModalOpen(false)}
        gmailUrl={gmailComposeData.url}
        subject={gmailComposeData.subject}
        to={gmailComposeData.to}
        cc={gmailComposeData.cc}
      />

      {/* Confirm Reset Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                  Restablecer datos originales
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Se restaurarán las secciones MOP-I y MOP-II con los valores iniciales de Proyección.xlsx. Podrás deshacer esta acción inmediatamente si cambias de opinión.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer shadow-xs"
              >
                Sí, restablecer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProyeccionModule;

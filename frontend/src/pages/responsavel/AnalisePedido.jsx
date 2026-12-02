import React, { useEffect, useState } from 'react';
import { useCatalog, useNavigation, useOrders, useToastActions } from '../../context/useApp';
import { OrderStatusBadge, ArtStatusBadge } from '../../components/common/Badge';
import { OrderTimeline } from '../../components/shared/OrderTimeline';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDate } from '../../utils/brazilianFormats';
import { artworkApi } from '../../services/auth.js';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  FileText,
  DollarSign,
  Play,
  Send,
  Printer,
  Info,
  Download
} from 'lucide-react';

export function AnalisePedido() {
  const {
    orders,
    ordersLoading,
    ordersError,
    reloadOrders,
    requestCorrection,
    approveArtwork,
    releaseToProduction,
    confirmPayment,
    downloadArtwork
  } = useOrders();
  const { settings } = useCatalog();
  const { selectedOrderId, navigateTo } = useNavigation();
  const { addToast } = useToastActions();

  const order = orders.find(o => o.id === selectedOrderId) || orders[0];
  const artVersions = order?.artVersions || [];
  const latestArt = artVersions[artVersions.length - 1];

  // Modals state
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [artPreview, setArtPreview] = useState({ url: '', type: '', loading: false, error: '' });

  // Correction modal form
  const [correctionReasonPreset, setCorrectionReasonPreset] = useState('Resolução da imagem insuficiente (< 150 DPI)');
  const [correctionDetailNote, setCorrectionDetailNote] = useState('');

  // Quotation edit form

  // Preflight checklist items (interactive inspection)
  const [checklist, setChecklist] = useState({
    cmyk: true,
    bleed: false,
    dpi: false,
    curves: true,
    safetyMargin: false,
    dimensionsMatch: false
  });

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    const ext = latestArt?.filename?.split('.').pop()?.toLowerCase();
    const extensionType = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff' }[ext] || '';
    if (!order?.dbId || !latestArt?.artworkId) {
      setArtPreview(latestArt?.previewUrl
        ? { url: latestArt.previewUrl, type: extensionType, loading: false, error: '' }
        : { url: '', type: '', loading: false, error: '' });
      return undefined;
    }
    setArtPreview({ url: '', type: '', loading: true, error: '' });
    artworkApi.download(order.dbId, latestArt.artworkId)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        const responseType = (blob.type || '').split(';')[0].trim().toLowerCase();
        const type = responseType.startsWith('image/') || responseType === 'application/pdf'
          ? responseType
          : extensionType || responseType;
        setArtPreview({ url: objectUrl, type, loading: false, error: '' });
      })
      .catch((error) => {
        if (active) setArtPreview({ url: '', type: '', loading: false, error: error.message || 'Não foi possível carregar a arte.' });
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [order?.dbId, latestArt?.artworkId, latestArt?.filename]);
  if (ordersLoading) {
    return (
      <div role="status" className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-gray-500">
        Carregando pedido para análise...
      </div>
    );
  }

  if (ordersError) {
    return (
      <div role="alert" className="max-w-3xl mx-auto bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3">
        <p className="text-sm font-bold text-rose-700">{ordersError}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={reloadOrders}
            className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
          >
            Tentar novamente
          </button>
          <button
            type="button"
            onClick={() => navigateTo('resp-pedidos')}
            className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold"
          >
            Voltar para fila de pedidos
          </button>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-3">
        <p className="text-sm font-bold text-gray-800">Nenhum pedido selecionado ou encontrado.</p>
        <p className="text-xs text-gray-500">Escolha um pedido na fila geral para iniciar a análise de pré-impressão.</p>
        <button
          type="button"
          onClick={() => navigateTo('resp-pedidos')}
          className="px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold transition"
        >
          Voltar para fila de pedidos
        </button>
      </div>
    );
  }
  const hasPendingCorrections = order.status === 'AGUARDANDO_CORRECAO';
  const canReleaseToProduction = order.status === 'APROVADO' && !hasPendingCorrections && order.payment?.status === 'PAGO';
  const quotationMarkupPercentage = Number(order.quotation?.markupPercentage ?? settings?.markupPercentage ?? 45);
  const quotationBasePrice = Number(order.quotation?.basePrice ?? (order.totalValue / (1 + quotationMarkupPercentage / 100)).toFixed(2));
  const quotationMarginAmount = Number(order.quotation?.marginAmount ?? (order.totalValue - quotationBasePrice).toFixed(2));

  const handleConfirmRequestCorrection = async (e) => {
    e.preventDefault();
    if (!correctionReasonPreset) {
      addToast('Selecione ou informe o motivo da correção.', 'warning');
      return;
    }
    setIsActionLoading(true);
    try {
      const result = await requestCorrection(order.id, correctionReasonPreset, correctionDetailNote);
      if (result?.ok) {
        setIsCorrectionModalOpen(false);
        setCorrectionDetailNote('');
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmApproval = async () => {
    if (!checklist.dimensionsMatch) {
      addToast('Confirme na checklist que as dimensões da arte correspondem ao tamanho contratado.', 'warning');
      return;
    }
    setIsActionLoading(true);
    try {
      const result = await approveArtwork(order.id, 'Arte aprovada tecnicamente: dimensões do arquivo compatíveis com o tamanho contratado; resolução, sangria e CMYK conferidos.');
      if (result?.ok) setIsApprovalModalOpen(false);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmRelease = async () => {
    setIsActionLoading(true);
    try {
      const result = await releaseToProduction(order.id);
      if (result?.ok) setIsReleaseModalOpen(false);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!window.confirm('Confirma que o Pix deste pedido foi recebido na conta da gráfica?')) return;
    setIsActionLoading(true);
    try { await confirmPayment(order.id); }
    finally { setIsActionLoading(false); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('resp-pedidos')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-brand-navy transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para fila de pedidos</span>
        </button>

        <span className="text-xs text-gray-500">
          Estação de Análise Técnica: <strong className="text-brand-navy">#{order.id}</strong>
        </span>
      </div>

      {/* Main Order Header & Action Bar */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-mono font-black text-lg text-gray-900 bg-gray-100 px-3 py-1 rounded-xl border border-gray-200">
                #{order.id}
              </span>
              <OrderStatusBadge status={order.status} size="lg" />
              <span className="text-xs text-gray-400">
                Solicitado em {formatDate(order.createdAt)}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-gray-900 mt-2">
              {order.serviceName}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Cliente: <strong>{order.clientName}</strong> {order.clientCompany ? `(${order.clientCompany})` : ''} {order.clientPhone ? `• Tel: ${order.clientPhone}` : ''}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {order.payment?.status === 'AGUARDANDO_CONFIRMACAO' && (
              <button type="button" disabled={isActionLoading} onClick={handleConfirmPayment} className="px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs disabled:opacity-60">
                Confirmar Pix recebido
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsCorrectionModalOpen(true)}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>Solicitar Correção</span>
            </button>

            <button
              type="button"
              onClick={() => setIsApprovalModalOpen(true)}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Aprovar Arte</span>
            </button>

            <div className="px-3.5 py-2.5 rounded-xl bg-gray-100 text-gray-800 font-bold text-xs flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-gray-600" />
              <span>Orcamento ({formatCurrency(order.totalValue)})</span>
            </div>

            <button
              type="button"
              onClick={() => setIsReleaseModalOpen(true)}
              disabled={!canReleaseToProduction}
              className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md transition-all ${
                canReleaseToProduction
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white scale-[1.02] hover:scale-105 animate-pulse'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
              title={
                !canReleaseToProduction
                  ? (order.status !== 'APROVADO' ? 'Aprove a arte técnica antes de liberar.' : 'Confirme o recebimento do Pix antes de liberar para produção.')
                  : 'Liberar pedido para impressão na gráfica'
              }
            >
              <Printer className="w-4 h-4" />
              <span>LIBERAR PARA PRODUÇÃO</span>
            </button>
          </div>
        </div>

        {/* Warning if cannot release yet */}
        {!canReleaseToProduction && order.status !== 'EM_PRODUCAO' && order.status !== 'FINALIZADO' && (
          <div className="flex items-center gap-2 text-xs bg-amber-50 text-amber-800 p-3 rounded-xl border border-amber-200">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>
              <strong>Trava de Segurança:</strong> Para liberar, a arte precisa estar aprovada, sem pendências, e o Pix deve estar confirmado pela equipe.
            </span>
          </div>
        )}

        {/* Order Specifications Breakdown */}
        <div>
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Requisitos Preenchidos pelo Cliente
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {Object.entries(order.specs || {}).map(([key, val]) => (
              <div key={key} className="bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                <span className="text-gray-400 text-[10px] uppercase font-bold block capitalize">
                  {key}
                </span>
                <span className="font-bold text-gray-800 block mt-0.5">
                  {val}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {order.observations?.trim() && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="mb-1 text-[10px] font-black uppercase tracking-wider text-amber-800">Observacoes do cliente</p>
          <p className="whitespace-pre-wrap">{order.observations}</p>
        </div>
      )}

      {/* Grid: Technical Inspection & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Technical File Preflight */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-brand-navy" />
                {latestArt
                  ? `Verificação Técnica do Arquivo (Versão Atual: v${latestArt.version})`
                  : 'Verificação Técnica do Arquivo'}
              </h3>
              {latestArt && <ArtStatusBadge status={latestArt.status} />}
            </div>

            {/* File specs */}
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-2 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="text-gray-500">Nome do Arquivo:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-gray-900">
                    {latestArt?.filename || 'Nenhuma arte anexada'}
                  </span>
                  {typeof latestArt?.artworkId === 'number' && (
                    <button
                      type="button"
                      onClick={() => downloadArtwork(order, latestArt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-navy text-white hover:bg-brand-dark text-[11px] font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Tamanho:</span>
                <span className="font-semibold text-gray-800">{latestArt?.fileSize || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Data de Envio:</span>
                <span className="text-gray-800">
                  {latestArt?.uploadedAt ? formatDate(latestArt.uploadedAt, { withTime: true }) : '-'}
                </span>
              </div>
              {latestArt?.technicalDetails && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Espaço de Cor:</span>
                    <span className="font-bold text-brand-navy">{latestArt.technicalDetails.colorSpace}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Resolução:</span>
                    <span className="font-bold text-emerald-600">{latestArt.technicalDetails.dpi}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Dimensões Técnicas:</span>
                    <span className="text-gray-800">{latestArt.technicalDetails.dimensionsMm}</span>
                  </div>
                </>
              )}
            </div>

            {/* Visual Preview */}
            <div className="border border-gray-200 rounded-xl overflow-hidden bg-slate-100">
              <div className="px-4 py-3 bg-white border-b border-gray-200">
                <p className="text-sm font-bold text-gray-900">Visualização da Arte Digital</p>
                <p className="text-xs text-gray-500 mt-0.5">Verifique se textos e logotipos estão dentro da margem de segurança.</p>
              </div>
              {artPreview.loading ? (
                <div className="min-h-[300px] flex flex-col items-center justify-center gap-3 text-sm text-gray-500">
                  <div className="w-6 h-6 border-2 border-brand-navy border-t-transparent rounded-full animate-spin" />
                  Carregando a arte enviada...
                </div>
              ) : artPreview.url && artPreview.type === 'application/pdf' ? (
                <iframe title={`Prévia de ${latestArt?.filename || 'arte enviada'}`} src={artPreview.url} className="w-full h-[480px] bg-white" />
              ) : artPreview.url && artPreview.type.startsWith('image/') ? (
                <div className="p-4 sm:p-6">
                  <div className="relative mx-auto max-h-[480px] min-h-[220px] w-fit max-w-full flex items-center justify-center rounded-lg bg-white border border-gray-200 overflow-hidden">
                    <img src={artPreview.url} alt={`Prévia da arte ${latestArt?.filename || ''}`} onError={() => { URL.revokeObjectURL(artPreview.url); setArtPreview((preview) => ({ ...preview, url: '', error: 'O navegador não consegue exibir este formato. Baixe o arquivo para conferir a arte.' })); }} className="max-h-[480px] max-w-full object-contain" />
                    <div className="absolute inset-[8%] border-2 border-dashed border-amber-500 pointer-events-none" />
                    <span className="absolute bottom-2 left-2 rounded bg-white/90 px-2 py-1 text-[10px] font-semibold text-amber-800 shadow">Margem de segurança: referência visual</span>
                  </div>
                </div>
              ) : (
                <div className="min-h-[240px] flex flex-col items-center justify-center px-6 py-8 text-center">
                  <FileText className="w-10 h-10 text-brand-navy mb-3" />
                  <p className="text-sm font-bold text-gray-800">{latestArt?.filename || 'Nenhum arquivo anexado'}</p>
                  <p className="text-xs text-gray-500 mt-1 max-w-md">
                    {artPreview.error || (latestArt?.artworkId ? 'Este formato não pode ser pré-visualizado no navegador. Baixe o arquivo para conferir a arte.' : 'Este pedido não tem um arquivo recuperável para prévia. Peça o reenvio da arte pelo portal do cliente.')}
                  </p>
                  {typeof latestArt?.artworkId === 'number' && (
                    <button type="button" onClick={() => downloadArtwork(order, latestArt)} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-brand-dark">
                      <Download className="w-4 h-4" /> Baixar arquivo para conferência
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Preflight Interactive Checklist */}
            <div className="pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2.5">Checklist Tecnico do Operador</h4>
              <div className="space-y-2 text-xs">
                {[
                  { id: 'cmyk', label: 'Cores em modo CMYK conferidas' },
                  { id: 'bleed', label: 'Sangria de corte conferida' },
                  { id: 'dpi', label: 'Resolucao da imagem adequada' },
                  { id: 'curves', label: 'Textos/fontes conferidos' },
                  { id: 'safetyMargin', label: 'Margem de seguranca respeitada' },
                  { id: 'dimensionsMatch', label: 'Dimensoes da arte compativeis com o tamanho contratado' }
                ].map((item) => (
                  <label key={item.id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={checklist[item.id]} onChange={(e) => setChecklist({ ...checklist, [item.id]: e.target.checked })} className="rounded text-brand-navy focus:ring-brand-cyan" />
                    <span className={checklist[item.id] ? 'text-gray-900 font-semibold' : 'text-gray-500'}>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Artwork Version History */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 border-b border-gray-100 pb-2">Historico de versoes da arte</h3>
            {artVersions.length ? artVersions.map((art) => (
              <div key={art.version} className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-gray-900">Arte v{art.version} ? {art.filename}</span>
                  <ArtStatusBadge status={art.status} />
                </div>
                {art.rejectionReason && <p className="mt-2 text-rose-700"><strong>Motivo:</strong> {art.rejectionReason} {art.correctionNote || ''}</p>}
                {art.clientCorrectionNote && <p className="mt-2 text-gray-600"><strong>Nota do cliente:</strong> {art.clientCorrectionNote}</p>}
                {typeof art.artworkId === 'number' && <button type="button" onClick={() => downloadArtwork(order, art)} className="mt-2 inline-flex items-center gap-1 text-brand-navy font-bold"><Download className="w-3.5 h-3.5" /> Baixar arte</button>}
              </div>
            )) : <p className="text-xs text-gray-400 text-center py-3">Nenhuma versao de arte registrada.</p>}
          </div>
        </div>

        {/* Right Column: Quotation and timeline */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-2"><DollarSign className="w-4 h-4 text-emerald-600" />Formacao de Orcamento</h3>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 text-gray-600"><span>Preco base (custos):</span><span className="font-semibold">{formatCurrency(quotationBasePrice)}</span></div>
              <div className="flex justify-between py-1 text-gray-600"><span>Margem de lucro aplicada:</span><span className="font-semibold">{quotationMarkupPercentage.toFixed(2)}%</span></div>
              <div className="flex justify-between py-1 text-gray-600"><span>Valor da margem:</span><span className="font-semibold text-emerald-700">{formatCurrency(quotationMarginAmount)}</span></div>
              <div className="pt-2 border-t border-gray-200 flex justify-between items-baseline font-bold"><span className="text-xs uppercase text-gray-800">Total do orcamento:</span><span className="text-xl font-black text-brand-navy">{formatCurrency(order.totalValue)}</span></div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm"><OrderTimeline timeline={order.timeline} /></div>
        </div>
      </div>

      {/* MODAL: SOLICITAR CORREÇÃO */}
      <Modal
        isOpen={isCorrectionModalOpen}
        onClose={() => setIsCorrectionModalOpen(false)}
        title="Solicitar Correção de Arquivo ao Cliente"
      >
        <form onSubmit={handleConfirmRequestCorrection} className="space-y-4">
          <div className="bg-amber-50 text-amber-900 p-3 rounded-xl border border-amber-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p>
              O pedido será colocado em <strong>Aguardando Correção</strong> e o cliente receberá esta notificação no portal dele com a área para enviar a versão corrigida (Arte v{artVersions.length + 1}).
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Motivo Padrão da Inconformidade
            </label>
            <select
              value={correctionReasonPreset}
              onChange={(e) => setCorrectionReasonPreset(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold focus:outline-none focus:border-brand-navy"
            >
              <option value="Resolução da imagem insuficiente (< 150 DPI)">
                Resolução da imagem insuficiente (&lt; 150 DPI)
              </option>
              <option value="Arquivo sem sangria de corte (necessário 1.5mm a 3mm)">
                Arquivo sem sangria de corte (necessário 1.5mm a 3mm)
              </option>
              <option value="Textos ou logotipos fora da margem de segurança (risco de corte)">
                Textos ou logotipos fora da margem de segurança (risco de corte)
              </option>
              <option value="Espaço de cores em RGB (conversão causará distorção de tom)">
                Espaço de cores em RGB (conversão causará distorção de tom)
              </option>
              <option value="Fontes não incorporadas ou não convertidas em curvas">
                Fontes não incorporadas ou não convertidas em curvas
              </option>
              <option value="Dimensão do arquivo incompatível com o produto contratado">
                Dimensão do arquivo incompatível com o produto contratado
              </option>
              <option value="Outro motivo específico">Outro motivo específico</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Orientações Detalhadas para o Cliente
            </label>
            <textarea
              rows={4}
              value={correctionDetailNote}
              onChange={(e) => setCorrectionDetailNote(e.target.value)}
              placeholder="Ex: Por favor, aumente a sangria na parte inferior e converta as cores para CMYK. O texto do rodapé está a apenas 1mm da linha de corte."
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:border-brand-navy"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsCorrectionModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isActionLoading}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isActionLoading ? 'Enviando...' : 'Confirmar e Notificar Cliente'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: APROVAR ARTE */}
      <Modal
        isOpen={isApprovalModalOpen}
        onClose={() => setIsApprovalModalOpen(false)}
        title="Confirmar Aprovação Técnica da Arte Gráfica"
      >
        <div className="space-y-4">
          <div className="bg-emerald-50 text-emerald-900 p-4 rounded-xl border border-emerald-200 text-xs space-y-2">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Você está aprovando a arte técnica do Pedido #{order.id}
            </p>
            <p className="text-emerald-800">
              Ao confirmar a aprovação, o arquivo será classificado como <strong>APROVADO</strong> e o pedido estará pronto para a Liberação de Produção.
            </p>
          </div>

          <p className="text-xs text-gray-600">
            Confirma que verificou as dimensões, resolução, sangria e espaço de cor do arquivo <strong>{latestArt?.filename || 'do pedido'}</strong>?
          </p>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsApprovalModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={isActionLoading}
              onClick={handleConfirmApproval}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isActionLoading ? 'Aprovando...' : 'Confirmar Aprovação da Arte'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* MODAL: LIBERAR PARA PRODUÇÃO */}
      <Modal
        isOpen={isReleaseModalOpen}
        onClose={() => setIsReleaseModalOpen(false)}
        title="Liberar Pedido para Produção no Chão de Fábrica"
      >
        <div className="space-y-4">
          <div className="bg-blue-50 text-blue-900 p-4 rounded-xl border border-blue-200 text-xs space-y-1.5">
            <p className="font-bold flex items-center gap-1.5 text-brand-navy">
              <Printer className="w-4 h-4 text-brand-cyan" />
              Envio para a Fila de Impressão & Acabamento
            </p>
            <p className="text-blue-800">
              O status do pedido #{order.id} mudará para <strong>EM PRODUÇÃO</strong>. A equipe de impressão receberá as ordens de serviço.
            </p>
          </div>

          <div className="space-y-1.5 text-xs text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100">
            <p><strong>Produto:</strong> {order.serviceName}</p>
            <p><strong>Cliente:</strong> {order.clientName}</p>
            <p><strong>Arquivo Aprovado:</strong> {latestArt?.filename || 'Sem arquivo anexado'} {latestArt ? `(Arte v${latestArt.version})` : ''}</p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsReleaseModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isActionLoading}
              onClick={handleConfirmRelease}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black shadow-md flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" />
              <span>{isActionLoading ? 'Liberando...' : 'Confirmar Liberação para Produção'}</span>
            </button>
          </div>
        </div>
      </Modal>


    </div>
  );
}

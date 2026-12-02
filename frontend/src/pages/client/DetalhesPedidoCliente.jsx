import React, { useState } from 'react';
import { useNavigation, useOrders, useToastActions } from '../../context/useApp';
import { OrderStatusBadge, ArtStatusBadge } from '../../components/common/Badge';
import { OrderTimeline } from '../../components/shared/OrderTimeline';
import { FileUploadZone } from '../../components/shared/FileUploadZone';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDate } from '../../utils/brazilianFormats';
import {
  ArrowLeft,
  AlertTriangle,
  UploadCloud,
  FileText,
  Send,
  Download
} from 'lucide-react';

export function DetalhesPedidoCliente() {
  const {
    orders,
    ordersLoading,
    ordersError,
    reloadOrders,
    submitClientCorrection,
    downloadArtwork,
    cancelOrder,
    requestPixPayment
  } = useOrders();
  const { selectedOrderId, navigateTo } = useNavigation();
  const { addToast } = useToastActions();

  const order = orders.find(o => o.id === selectedOrderId) || orders[0];

  const [newCorrectionFile, setNewCorrectionFile] = useState(null);
  const [correctionNote, setCorrectionNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPaymentLoading, setIsPaymentLoading] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  if (ordersLoading) {
    return (
      <div role="status" className="p-8 text-center bg-white rounded-2xl border border-gray-200 text-sm text-gray-500">
        Carregando detalhes do pedido...
      </div>
    );
  }

  if (ordersError) {
    return (
      <div role="alert" className="p-8 text-center bg-white rounded-2xl border border-rose-200 space-y-3">
        <p className="text-sm font-bold text-rose-700">{ordersError}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={reloadOrders}
            className="px-4 py-2 bg-brand-navy text-white rounded-xl text-xs font-bold"
          >
            Tentar novamente
          </button>
          <button
            type="button"
            onClick={() => navigateTo('meus-pedidos')}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold"
          >
            Voltar para meus pedidos
          </button>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-gray-200">
        <p className="text-gray-600">Pedido não encontrado.</p>
        <button
          type="button"
          onClick={() => navigateTo('meus-pedidos')}
          className="mt-3 px-4 py-2 bg-brand-navy text-white rounded-xl text-xs font-bold"
        >
          Voltar para meus pedidos
        </button>
      </div>
    );
  }

  const artVersions = order.artVersions || [];
  const isAwaitingCorrection = order.status === 'AGUARDANDO_CORRECAO';
  const latestArt = artVersions[artVersions.length - 1];
  const canCancel = !['EM_PRODUCAO', 'FINALIZADO', 'CANCELADO'].includes(order.status);
  const payment = order.payment || {};

  const handleRequestPix = async () => {
    setIsPaymentLoading(true);
    try { await requestPixPayment(order.id); }
    finally { setIsPaymentLoading(false); }
  };

  const handleCancelOrder = () => setIsCancelModalOpen(true);

  const handleConfirmCancellation = async () => {
    setIsCancelling(true);
    try {
      const result = await cancelOrder(order.id);
      if (result?.ok) setIsCancelModalOpen(false);
    } finally {
      setIsCancelling(false);
    }
  };

  const copyPixKey = async () => {
    try {
      await navigator.clipboard.writeText(payment.pixKey || '');
      addToast('Chave Pix copiada.', 'success');
    } catch { addToast('Não foi possível copiar. Selecione e copie a chave manualmente.', 'warning'); }
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (!newCorrectionFile) {
      addToast('Por favor, anexe o arquivo com as correções solicitadas.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitClientCorrection(order.id, newCorrectionFile, correctionNote);
      if (result?.ok) {
        setNewCorrectionFile(null);
        setCorrectionNote('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('meus-pedidos')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-brand-navy transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para Meus Pedidos</span>
        </button>

        <span className="text-xs text-gray-400">
          Pedido: <strong className="text-gray-800">#{order.id}</strong>
        </span>
      </div>

      {/* Main Order Header */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-mono font-black text-lg text-gray-900 bg-gray-100 px-3 py-1 rounded-xl border border-gray-200">
                #{order.id}
              </span>
              <OrderStatusBadge status={order.status} size="lg" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 mt-2">
              {order.serviceName}
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Solicitado em {formatDate(order.createdAt, { withTime: true })} por {order.clientName}
            </p>
          </div>

          <div className="text-left sm:text-right bg-gray-50 p-4 rounded-xl border border-gray-100">
            <span className="text-[10px] text-gray-400 uppercase font-bold block">
              Valor Total do Pedido
            </span>
            <span className="text-2xl font-black text-brand-navy block">
              {formatCurrency(order.totalValue)}
            </span>
            <span className="text-[11px] text-emerald-600 font-semibold">
              {order.quotation?.status || 'Orçamento Calculado'}
            </span>
          </div>
        </div>

        {/* Specifications Grid */}
        <div>
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2.5">
            Especificações Contratadas
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {Object.entries(order.specs || {}).map(([key, val]) => (
              <div key={key} className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                <span className="text-gray-400 block text-[10px] uppercase font-semibold capitalize">
                  {key}
                </span>
                <span className="font-bold text-gray-800 block mt-0.5">
                  {val}
                </span>
              </div>
            ))}
          </div>
        </div>

        {order.observations && (
          <div className="bg-blue-50/60 border border-blue-100 p-3.5 rounded-xl text-xs text-gray-700">
            <strong className="text-brand-navy block mb-0.5">Observações do Cliente:</strong>
            {order.observations}
          </div>
        )}
      </div>

      {order.status === 'APROVADO' && payment.status !== 'PAGO' && (
        <section className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-3">
          <div>
            <h2 className="font-black text-gray-900">Pagamento por Pix</h2>
            <p className="text-xs text-gray-600 mt-1">Com a arte aprovada, solicite os dados Pix para pagar o valor confirmado. A gráfica confere o recebimento antes de liberar a produção.</p>
          </div>
          {!payment.pixKey ? (
            <button type="button" onClick={handleRequestPix} disabled={isPaymentLoading} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-60">
              {isPaymentLoading ? 'Carregando...' : 'Ver dados para pagar com Pix'}
            </button>
          ) : (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm space-y-2">
              <p><strong>Valor:</strong> {formatCurrency(payment.amount)}</p>
              <p><strong>Recebedor:</strong> {payment.recipient}</p>
              <p className="break-all"><strong>Chave Pix:</strong> {payment.pixKey}</p>
              <button type="button" onClick={copyPixKey} className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold">Copiar chave</button>
              <p className="text-xs text-emerald-900">Após pagar, aguarde a conferência da gráfica. Este site não confirma a transferência automaticamente.</p>
              {payment.status === 'AGUARDANDO_CONFIRMACAO' && <p className="text-xs font-bold text-amber-800">Pagamento aguardando conferência.</p>}
            </div>
          )}
        </section>
      )}
      {payment.status === 'PAGO' && <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900"><strong>Pix confirmado.</strong> A gráfica pode liberar o pedido para produção.</div>}
      {payment.status === 'REEMBOLSO_PENDENTE' && <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">Pedido cancelado. A gráfica precisa combinar e registrar o reembolso do Pix manualmente.</div>}
      {canCancel && <div className="text-right"><button type="button" onClick={handleCancelOrder} className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold">Cancelar pedido</button></div>}

      {/* CORRECTION REQUEST BOX & SUBMISSION FORM */}
      {isAwaitingCorrection && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-6 shadow-md space-y-5 animate-in fade-in duration-300">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <AlertTriangle className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-rose-600 bg-rose-100 px-2 py-0.5 rounded-full">
                Pendência Técnica Identificada
              </span>
              <h2 className="text-base sm:text-lg font-black text-rose-950 mt-1">
                A pré-impressão solicitou correção no arquivo da arte gráfica
              </h2>
              <p className="text-xs text-rose-800 mt-0.5">
                Para que o seu material saia com a melhor qualidade sem cortes indesejados, ajuste seu arquivo e envie uma nova versão abaixo.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-rose-200 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-rose-900 border-b border-rose-100 pb-2">
              <span>Motivo: <strong className="text-rose-700">{latestArt?.rejectionReason || 'Arquivo fora dos padrões de impressão'}</strong></span>
              <span className="text-[11px] text-gray-400 font-normal">
                Analisado por {latestArt?.reviewedBy || 'Equipe Técnica'}
              </span>
            </div>

            <p className="text-xs text-gray-800 leading-relaxed font-medium">
              "{latestArt?.correctionNote || 'Por favor, revise a sangria e o espaço de cores do arquivo.'}"
            </p>
          </div>

          <form onSubmit={handleSubmitCorrection} className="bg-white rounded-xl p-5 border border-rose-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-rose-600" />
              <span>Enviar Nova Versão da Arte (Arte v{artVersions.length + 1})</span>
            </h3>

            <FileUploadZone
              selectedFile={newCorrectionFile}
              onFileSelect={(file) => setNewCorrectionFile(file)}
              onRemoveFile={() => setNewCorrectionFile(null)}
              label="Selecione o arquivo corrigido"
            />

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                O que foi alterado nesta versão? (Observação para a gráfica)
              </label>
              <textarea
                rows={2}
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
                placeholder="Ex: Converti as fontes para curvas, adicionei a sangria de 3mm e converti as cores para CMYK."
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-rose-500 transition"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting || !newCorrectionFile}
                className={`px-6 py-2.5 rounded-xl font-bold text-xs text-white transition flex items-center gap-2 shadow-sm ${
                  isSubmitting || !newCorrectionFile
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-rose-600 hover:bg-rose-700 hover:scale-105'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Enviando nova versão...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Confirmar e Reenviar Arte Corrigida</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ARTWORK VERSIONS HISTORY */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-cyan" />
              Histórico de Versões da Arte Gráfica
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Todas as versões enviadas permanecem registradas para controle de qualidade e auditoria.
            </p>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            Total: {artVersions.length} versão(ões)
          </span>
        </div>

        <div className="space-y-3">
          {artVersions.length > 0 ? (
            artVersions.map((art) => (
              <div
                key={art.version}
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                  art.status === 'APROVADA'
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : art.status === 'REPROVADA'
                    ? 'bg-rose-50/40 border-rose-200'
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-black text-xs text-gray-800 shadow-sm">
                    v{art.version}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-gray-900 font-mono">
                        {art.filename}
                      </span>
                      <ArtStatusBadge status={art.status} />
                      <span className="text-[11px] text-gray-400">
                        ({art.fileSize})
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-500 mt-1">
                      Enviado em: {formatDate(art.uploadedAt, { withTime: true })}
                      {art.reviewedBy && ` • Revisado por ${art.reviewedBy}`}
                    </p>

                    {art.rejectionReason && (
                      <p className="text-xs text-rose-700 font-semibold mt-1">
                        Motivo da reprovação: {art.rejectionReason}
                      </p>
                    )}
                    {art.clientCorrectionNote && (
                      <p className="text-xs text-gray-600 italic mt-0.5">
                        Nota do cliente: "{art.clientCorrectionNote}"
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  {typeof art.artworkId === 'number' && (
                    <button
                      type="button"
                      onClick={() => downloadArtwork(order, art)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-brand-navy text-brand-navy hover:bg-brand-navy/5 text-[11px] font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar</span>
                    </button>
                  )}
                  <span className="text-[11px] text-gray-400 font-medium">
                    {art.status === 'APROVADA' ? 'Versão Final Aprovada' : 'Arquivo Arquivado'}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-gray-400 text-center py-6">
              Nenhuma versão de arte registrada neste pedido até o momento.
            </p>
          )}
        </div>
      </div>

      {/* TIMELINE OF ORDER PROGRESS */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-sm">
        <OrderTimeline timeline={order.timeline} />
      </div>

      <Modal isOpen={isCancelModalOpen} onClose={() => !isCancelling && setIsCancelModalOpen(false)} title="Cancelar pedido" maxWidth="max-w-lg">
        <div className="space-y-5">
          <div className="flex gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-white text-rose-600 border border-rose-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-gray-900">Tem certeza que deseja cancelar?</p>
              <p className="text-sm text-gray-600 mt-1">O pedido será encerrado e não poderá continuar para produção.</p>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 flex items-center justify-between gap-4">
            <div><p className="text-[11px] uppercase font-bold tracking-wide text-gray-500">Pedido #{order.id}</p><p className="text-sm font-semibold text-gray-900 mt-0.5">{order.serviceName}</p></div>
            <div className="text-right"><p className="text-[11px] text-gray-500">Valor</p><p className="font-black text-gray-900">{formatCurrency(order.totalValue)}</p></div>
          </div>
          {payment.status === 'PAGO' && <p className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">Como o Pix já foi pago, a gráfica precisará combinar o reembolso manualmente.</p>}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
            <button type="button" onClick={() => setIsCancelModalOpen(false)} disabled={isCancelling} className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-sm hover:bg-gray-50 disabled:opacity-50">Manter pedido</button>
            <button type="button" onClick={handleConfirmCancellation} disabled={isCancelling} className="px-5 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-sm hover:bg-rose-700 disabled:opacity-60">{isCancelling ? 'Cancelando...' : 'Sim, cancelar pedido'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

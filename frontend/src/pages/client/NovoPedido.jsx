import React, { useEffect, useMemo, useState } from 'react';
import { useAuth, useCatalog, useNavigation, useOrders, useToastActions } from '../../context/useApp';
import { orderApi } from '../../services/auth.js';
import { FileUploadZone } from '../../components/shared/FileUploadZone';
import { Modal } from '../../components/common/Modal';
import { formatCurrency } from '../../utils/brazilianFormats';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  ShoppingCart
} from 'lucide-react';

export function NovoPedido() {
  const {
    services,
    servicesLoading,
    servicesError,
    reloadServices
  } = useCatalog();
  const { createOrder, addToCart } = useOrders();
  const { currentUser } = useAuth();
  const { selectedServiceId, navigateTo } = useNavigation();
  const { addToast } = useToastActions();

  const service = services.find(s => String(s.id) === String(selectedServiceId))
    || (!selectedServiceId ? services[0] : null);

  const defaultSpecs = useMemo(() => {
    if (!service?.requirements) return {};
    const initial = {};
    Object.entries(service.requirements).forEach(([key, config]) => {
      if (config.type === 'select') {
        initial[key] = config.default || config.options?.[0] || '';
      } else if (config.type === 'number') {
        initial[key] = config.default || 1;
      }
    });
    return initial;
  }, [service]);

  const [specOverridesByService, setSpecOverridesByService] = useState({});
  const [uploadedFile, setUploadedFile] = useState(null);
  const [clientObservations, setClientObservations] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [quote, setQuote] = useState({ key: '', price: null, error: '' });
  const [artworkRatio, setArtworkRatio] = useState({ status: 'idle', actual: null, pixelWidth: null, pixelHeight: null });

  const formSpecs = useMemo(
    () => ({ ...defaultSpecs, ...(service ? specOverridesByService[service.id] : {}) }),
    [defaultSpecs, specOverridesByService, service]
  );

  const selectedPricingVariant = (service?.pricing?.variants || []).find((variant) => variant.name === formSpecs.variacao);
  const artworkWidth = Number(selectedPricingVariant?.width ?? formSpecs.largura);
  const artworkHeight = Number(selectedPricingVariant?.height ?? formSpecs.altura);
  const hasPhysicalDimensions = artworkWidth > 0 && artworkHeight > 0;

  useEffect(() => {
    if (!uploadedFile || !hasPhysicalDimensions) {
      setArtworkRatio({ status: 'idle', actual: null, pixelWidth: null, pixelHeight: null });
      return undefined;
    }

    const extension = uploadedFile.name?.split('.').pop()?.toLowerCase();
    if (!['png', 'jpg', 'jpeg'].includes(extension) || !uploadedFile.raw) {
      setArtworkRatio({ status: 'manual', actual: null, pixelWidth: null, pixelHeight: null });
      return undefined;
    }

    let active = true;
    const objectUrl = URL.createObjectURL(uploadedFile.raw);
    const image = new Image();
    setArtworkRatio({ status: 'checking', actual: null, pixelWidth: null, pixelHeight: null });
    image.onload = () => {
      if (!active) return;
      const actual = image.naturalWidth / image.naturalHeight;
      const target = artworkWidth / artworkHeight;
      setArtworkRatio({
        status: Math.abs(actual - target) / target <= 0.03 ? 'match' : 'mismatch',
        actual, pixelWidth: image.naturalWidth, pixelHeight: image.naturalHeight
      });
    };
    image.onerror = () => {
      if (active) setArtworkRatio({ status: 'manual', actual: null, pixelWidth: null, pixelHeight: null });
    };
    image.src = objectUrl;
    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [uploadedFile, hasPhysicalDimensions, artworkWidth, artworkHeight]);

  const currentQuoteKey = JSON.stringify([service?.id ?? null, formSpecs]);

  const hasQuantityField = Boolean(service?.requirements?.quantidade);
  const rawQuantity = formSpecs.quantidade;
  const parsedQuantity = Number(rawQuantity);
  const quantityError =
    hasQuantityField &&
    (rawQuantity === '' ||
      rawQuantity === null ||
      rawQuantity === undefined ||
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 1 ||
      parsedQuantity > 100000)
      ? 'Informe uma quantidade entre 1 e 100.000.'
      : '';

  useEffect(() => {
    if (!service || quantityError) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      orderApi.quote(service.id, formSpecs)
        .then((price) => {
          if (active) setQuote({ key: currentQuoteKey, price, error: '' });
        })
        .catch((error) => {
          if (active) {
            setQuote({
              key: currentQuoteKey,
              price: null,
              error: error.message || 'Não foi possível calcular o valor.'
            });
          }
        });
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [service, formSpecs, currentQuoteKey, quantityError]);

  const quoteLoading = Boolean(service) && !quantityError && quote.key !== currentQuoteKey;
  const quoteError = quantityError || (!quoteLoading ? quote.error : '');
  const totalCalculated = !quantityError && !quoteLoading && !quote.error && quote.price !== null ? quote.price : null;
  const canSubmitOrder = !isSubmitting && !quantityError && !quoteLoading && totalCalculated !== null;

  if (servicesLoading) {
    return (
      <div role="status" className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-gray-500">
        Carregando serviço...
      </div>
    );
  }

  if (servicesError) {
    return (
      <div role="alert" className="max-w-2xl mx-auto bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4">
        <p className="text-sm font-bold text-rose-700">{servicesError}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={reloadServices}
            className="px-5 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold"
          >
            Tentar novamente
          </button>
          <button
            type="button"
            onClick={() => navigateTo('catalogo')}
            className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold"
          >
            Voltar para o catálogo
          </button>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4">
        <p className="text-sm font-bold text-gray-800">Nenhum serviço disponível no momento.</p>
        <button
          type="button"
          onClick={() => navigateTo('catalogo')}
          className="px-5 py-2.5 rounded-xl bg-brand-navy text-white text-xs font-bold"
        >
          Voltar para o catálogo
        </button>
      </div>
    );
  }

  const handleSpecChange = (key, value) => {
    setSpecOverridesByService(prev => ({
      ...prev,
      [service.id]: {
        ...(prev[service.id] || {}),
        [key]: value
      }
    }));
  };

  const validateArtwork = () => {
    if (service.requirements?.uploadArte?.required && !uploadedFile) {
      addToast('Por favor, faça o upload do arquivo de arte gráfica antes de continuar.', 'warning');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmitOrder || !validateArtwork()) return;
    setIsConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      const result = await createOrder({
        serviceId: service.id,
        serviceName: service.name,
        specs: formSpecs,
        totalValue: Number(totalCalculated.toFixed(2)),
        observations: clientObservations,
        file: uploadedFile
      });
      if (result?.ok) setIsConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddToCart = () => {
    if (!canSubmitOrder || !validateArtwork()) return;
    const specsSummary = Object.entries(formSpecs)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' • ');

    addToCart({
      serviceId: service.id,
      name: service.name,
      image: service.image,
      price: Number(totalCalculated.toFixed(2)),
      specs: formSpecs,
      specsSummary: specsSummary || service.unit,
      observations: clientObservations,
      file: uploadedFile,
      deliveryDays: service.deliveryDays
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Back Button & Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('catalogo')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-brand-navy transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para o catálogo</span>
        </button>

        <span className="text-xs text-gray-400">
          Categoria: <strong className="text-gray-700">{service.category}</strong>
        </span>
      </div>

      {/* Main Order Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form & Requirements */}
        <div className="lg:col-span-7 space-y-6">
          {/* Service Header Info */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <img
                src={service.image}
                alt={service.name}
                className="w-20 h-20 rounded-xl object-cover border border-gray-100 flex-shrink-0"
              />
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-navy bg-brand-navy/10 px-2.5 py-0.5 rounded-full">
                  {service.category}
                </span>
                <h1 className="text-lg sm:text-xl font-black text-gray-900 mt-1 leading-snug">
                  {service.name}
                </h1>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  {service.description}
                </p>
                <div className="flex items-center gap-4 text-xs text-gray-600 mt-2 font-medium">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-brand-yellow" />
                    Produção em {service.deliveryDays} dias úteis
                  </span>
                  <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Checagem técnica inclusa
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Requirements Form */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
            <div className="border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-brand-cyan" />
                Especificações & Requisitos do Serviço
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Estes campos adaptam-se dinamicamente conforme os requisitos deste produto.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Object.entries(service.requirements || {}).map(([key, config]) => {
                if (key === 'uploadArte') return null;

                if (key === 'quantidade' && config.type === 'select') {
                  const options = config.options || [];
                  return (
                    <div key={key} className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        {config.label}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        step={1}
                        value={formSpecs[key] ?? ''}
                        onChange={(e) =>
                          handleSpecChange(key, e.target.value === '' ? '' : Number(e.target.value))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-brand-navy transition"
                      />
                      {options.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {options.map(opt => {
                            const isSelected = Number(formSpecs[key]) === Number(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleSpecChange(key, Number(opt))}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                  isSelected
                                    ? 'bg-brand-navy text-white border-brand-navy'
                                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-brand-navy/50'
                                }`}
                              >
                                {opt} un.
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                if (config.type === 'select') {
                  return (
                    <div key={key} className={config.options.length > 4 ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        {config.label}
                      </label>
                      <select
                        value={formSpecs[key] ?? config.default}
                        onChange={(e) => handleSpecChange(key, e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-brand-navy transition"
                      >
                        {config.options.map(opt => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {key === 'variacao' && selectedPricingVariant && (
                        <p className="mt-2 rounded-lg bg-cyan-50 px-3 py-2 text-[11px] text-cyan-900">
                          Dimensões predefinidas: <strong>{selectedPricingVariant.width} × {selectedPricingVariant.height} cm</strong>
                          {selectedPricingVariant.material && <> · Material: <strong>{selectedPricingVariant.material}</strong></>}
                        </p>
                      )}
                    </div>
                  );
                }

                if (config.type === 'number') {
                  return (
                    <div key={key}>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        {config.label}
                      </label>
                      <input
                        type="number"
                        min={config.min || 1}
                        max={config.max || 10000}
                        value={formSpecs[key] ?? config.default}
                        onChange={(e) => handleSpecChange(key, e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900 focus:bg-white focus:outline-none focus:border-brand-navy transition"
                      />
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Observations / Technical Notes */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Observações Especiais para a Impressão (Opcional)
              </label>
              <textarea
                rows={3}
                value={clientObservations}
                onChange={(e) => setClientObservations(e.target.value)}
                placeholder="Ex: Favor dar atenção especial à logo dourada; deixar margem extra de 10mm; etc."
                className="w-full px-3.5 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-brand-navy transition"
              />
            </div>
          </div>

          {/* Artwork Upload Section */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <FileUploadZone
              selectedFile={uploadedFile}
              onFileSelect={(file) => setUploadedFile(file)}
              onRemoveFile={() => setUploadedFile(null)}
              label="Envio de Arte Gráfica (PDF, CDR, AI, PSD, PNG)"
            />
            {hasPhysicalDimensions && uploadedFile && (
              <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                {artworkRatio.status === 'checking' && 'Lendo as proporções do arquivo…'}
                {(artworkRatio.status === 'match' || artworkRatio.status === 'mismatch') && (
                  <>
                    <p>Proporção da arte: <strong>{artworkRatio.pixelWidth} × {artworkRatio.pixelHeight} px ({artworkRatio.actual.toFixed(2)}:1)</strong></p>
                    <p className="mt-1">Tamanho escolhido: <strong>{artworkWidth} × {artworkHeight} cm ({(artworkWidth / artworkHeight).toFixed(2)}:1)</strong></p>
                    <p className="mt-1 text-sky-800">A compatibilidade e a aprovação serão avaliadas pelo responsável técnico.</p>
                  </>
                )}
                {artworkRatio.status === 'manual' && `Tamanho escolhido: ${artworkWidth} × ${artworkHeight} cm. O responsável técnico avaliará as dimensões do arquivo e decidirá sobre a aprovação.`}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Order Summary & Customer Info */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-md sticky top-24 space-y-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-gray-900 border-b border-gray-100 pb-3">
              Resumo do Pedido & Orçamento
            </h3>

            {/* Spec breakdown */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-50">
                <span className="text-gray-500">Produto:</span>
                <span className="font-bold text-gray-900">{service.name}</span>
              </div>
              {Object.entries(formSpecs).map(([k, val]) => (
                <div key={k} className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-500 capitalize">{k}:</span>
                  <span className="font-medium text-gray-800 text-right max-w-[200px] truncate">{val}</span>
                </div>
              ))}
              <div className="flex justify-between py-1 border-b border-gray-50">
                <span className="text-gray-500">Arquivo de Arte:</span>
                <span className={`font-bold ${uploadedFile ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {uploadedFile ? uploadedFile.name : 'Pendente de anexo'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-50">
                <span className="text-gray-500">Checagem de Arquivo:</span>
                <span className="font-bold text-emerald-600">Grátis (Inclusa)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-50">
                <span className="text-gray-500">Balcão de Retirada:</span>
                <span className="font-bold text-gray-800">Delmiro Gouveia - AL (Grátis)</span>
              </div>
            </div>

            {/* Customer Details Box */}
            <div className="pt-2 border-t border-gray-100">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
                Dados do Solicitante
              </span>
              <div className="space-y-1.5 text-xs text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100">
                <p><strong>{currentUser?.name || 'Cliente autenticado'}</strong></p>
                <p className="text-gray-500 text-[11px]">
                  {currentUser?.email || '-'} {currentUser?.phone ? `• ${currentUser.phone}` : ''}
                </p>
              </div>
            </div>

            {/* Total Price Display */}
            <div className="pt-3 border-t border-gray-200">
              <span className="text-xs text-gray-400 block font-bold uppercase">
                Total Calculado do Pedido
              </span>
              <div className="flex items-baseline justify-between mt-1 gap-2">
                {quoteLoading ? (
                  <span className="text-base font-bold text-gray-500">Calculando...</span>
                ) : quoteError ? (
                  <span className="text-xs font-semibold text-rose-600">{quoteError}</span>
                ) : (
                  <span className="text-2xl sm:text-3xl font-black text-brand-navy">
                    {formatCurrency(totalCalculated)}
                  </span>
                )}
              </div>
              {totalCalculated !== null && !quoteLoading && !quoteError && (
                <p className="mt-1 text-[10px] text-gray-500">Valor final com custos e margem da gráfica incluídos.</p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmitOrder}
                className={`w-full py-3.5 px-4 rounded-xl font-black text-sm text-gray-950 transition-all shadow-md flex items-center justify-center gap-2 ${
                  !canSubmitOrder
                    ? 'bg-gray-300 cursor-not-allowed text-gray-600'
                    : 'bg-[#ffdd00] hover:bg-[#ffe633] hover:scale-[1.02]'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-gray-900 border-t-transparent rounded-full animate-spin"></div>
                    <span>Enviando Pedido & Arte...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Finalizar Pedido & Enviar para Análise</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!canSubmitOrder}
                className="w-full py-2.5 px-4 rounded-xl border border-brand-navy text-brand-navy hover:bg-brand-navy/5 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xs transition flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Adicionar ao Carrinho</span>
              </button>
            </div>

            <p className="text-[11px] text-gray-400 text-center leading-tight">
              Após o envio, a equipe de pré-impressão da PrintPro revisará seu arquivo. Você poderá acompanhar o status em tempo real.
            </p>
          </div>
        </div>
      </div>
      <Modal isOpen={isConfirmOpen} onClose={() => !isSubmitting && setIsConfirmOpen(false)} title="Confirmar seu pedido" maxWidth="max-w-lg">
        <div className="space-y-5">
          <div className="flex gap-4 rounded-2xl bg-amber-50 border border-amber-200 p-4">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-[#ffdd00] text-gray-900 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="font-bold text-gray-900">Revise antes de enviar</p>
              <p className="text-sm text-gray-600 mt-1">A gráfica vai conferir a arte e poderá ajustar este orçamento antes de iniciar a produção.</p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 p-4">
            <div><p className="text-xs text-gray-500">Serviço</p><p className="font-bold text-gray-900">{service.name}</p></div>
            <div className="text-right"><p className="text-xs text-gray-500">Estimativa atual</p><p className="text-lg font-black text-brand-navy">{formatCurrency(totalCalculated)}</p></div>
          </div>
          <p className="text-xs text-gray-500">Nenhum pagamento será feito agora. O Pix ficará disponível após a aprovação do pedido.</p>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <button type="button" onClick={() => setIsConfirmOpen(false)} disabled={isSubmitting} className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-sm hover:bg-gray-50 disabled:opacity-50">Revisar pedido</button>
            <button type="button" onClick={handleConfirmSubmit} disabled={isSubmitting} className="px-5 py-2.5 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-dark disabled:opacity-60">{isSubmitting ? 'Enviando...' : 'Confirmar e enviar'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

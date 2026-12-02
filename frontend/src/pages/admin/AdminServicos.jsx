import React, { useState } from 'react';
import { useCatalog } from '../../context/useApp';
import { Modal } from '../../components/common/Modal';
import { formatCurrency } from '../../utils/brazilianFormats';
import {
  Tag,
  Plus,
  Edit2,
  Sliders,
  Power,
  CheckCircle2,
  Trash2,
  PlusCircle
} from 'lucide-react';

export function AdminServicos() {
  const {
    services,
    servicesLoading,
    servicesError,
    reloadServices,
    settings,
    addService,
    updateService,
    toggleServiceStatus,
    updateServiceRequirements
  } = useCatalog();

  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isRequirementsModalOpen, setIsRequirementsModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  // Service form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState('500 unidades');
  const [deliveryDays, setDeliveryDays] = useState(2);
  const [image, setImage] = useState('');
  const [popular, setPopular] = useState(false);
  const [badge, setBadge] = useState('');
  const [variants, setVariants] = useState([]);
  const newVariant = (name = '') => ({ name, width: '', height: '', material: '', consumption: '1', unit: 'unidade', unitCost: '0', additionalCost: '0' });
  const fixedSizeVariants = (savedVariants = []) => ['P', 'M', 'G'].map((size) => {
    const saved = savedVariants.find((variant) => String(variant.name).trim().toUpperCase() === size);
    return saved ? {
      ...newVariant(size), ...saved, name: size,
      width: saved.width ?? '', height: saved.height ?? '', material: saved.material || '',
      consumption: saved.consumption ?? '1', unit: saved.unit || 'unidade', unitCost: saved.unitCost ?? '0'
    } : newVariant(size);
  });

  // Requirements editor state
  const [currentRequirements, setCurrentRequirements] = useState({});
  const [newReqKey, setNewReqKey] = useState('');
  const [newReqLabel, setNewReqLabel] = useState('');
  const [newReqOptions, setNewReqOptions] = useState('');

  const handleOpenCreateService = () => {
    setSelectedService(null);
    setName('');
    setCategory('');
    setDescription('');
    setUnit('500 unidades');
    setDeliveryDays(2);
    setImage('https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600');
    setPopular(false);
    setBadge('');
    setVariants(fixedSizeVariants());
    setModalError('');
    setIsServiceModalOpen(true);
  };

  const handleOpenEditService = (service) => {
    setSelectedService(service);
    setName(service.name);
    setCategory(service.category);
    setDescription(service.description);
    setUnit(service.unit);
    setDeliveryDays(service.deliveryDays);
    setImage(service.image);
    setPopular(Boolean(service.popular));
    setBadge(service.badge || '');
    setVariants(fixedSizeVariants(service.pricing?.variants || []));
    setModalError('');
    setIsServiceModalOpen(true);
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setModalError('');
    setIsSaving(true);
    try {
      const normalizedVariants = ['P', 'M', 'G'].map((size) => {
        const variant = variants.find((item) => item.name === size) || newVariant(size);
        return {
          name: size,
          width: variant.width === '' ? null : Number(variant.width),
          height: variant.height === '' ? null : Number(variant.height),
          material: variant.material.trim(),
          consumption: Number(variant.consumption || 0),
          unit: variant.unit.trim() || 'unidade',
          unitCost: Number(variant.unitCost || 0),
          additionalCost: 0
        };
      });
      if (normalizedVariants.some((variant) => !variant.material || !variant.unit || !(variant.width > 0) || !(variant.height > 0) || !(variant.consumption > 0) || !Number.isFinite(variant.unitCost) || !(variant.unitCost > 0))) {
        setModalError('Informe largura, altura, material, consumo e custo válidos para os tamanhos P, M e G.');
        setIsSaving(false);
        return;
      }
      const isLargeFormat = category.toLowerCase().includes('banner') || category.toLowerCase().includes('comunica');
      const requirements = { ...(selectedService?.requirements || {}) };
      delete requirements.largura;
      delete requirements.altura;
      requirements.variacao = { label: 'Tamanho / formato', type: 'select', options: normalizedVariants.map((variant) => variant.name), default: normalizedVariants[0].name, required: true };
      if (!selectedService) {
        requirements.quantidade = {
          label: isLargeFormat ? 'Quantidade de peças' : 'Quantidade',
          type: 'select',
          options: isLargeFormat ? ['1', '2', '3', '5', '10'] : ['100', '250', '500', '1000'],
          default: isLargeFormat ? '1' : '500'
        };
        requirements.uploadArte = { label: 'Arquivo de Arte', type: 'file', required: true };
      }
      const referenceText = String(unit).match(/^\s*([\d.]+)/)?.[1] || '1';
      const referenceQuantity = Math.max(1, Number(referenceText.replace(/\./g, '')) || 1);
      const markup = 1 + Number(settings?.markupPercentage ?? 45) / 100;
      const sizeP = normalizedVariants.find((variant) => variant.name === 'P');
      const calculatedPPrice = (sizeP.consumption * sizeP.unitCost + sizeP.additionalCost) * referenceQuantity * markup;
      const payload = {
        name, category, description, priceFrom: Number(calculatedPPrice.toFixed(2)), unit,
        deliveryDays: Number(deliveryDays), image, popular, badge: badge.trim() || null,
        requirements, pricing: { variants: normalizedVariants }
      };
      if (selectedService) await updateService(selectedService.id, payload);
      else await addService(payload);
      setIsServiceModalOpen(false);
    } catch (error) {
      setModalError(error.message || 'Erro ao salvar serviço.');
    } finally {
      setIsSaving(false);
    }
  };

  // Requirements Modal
  const handleOpenRequirements = (service) => {
    setSelectedService(service);
    setCurrentRequirements({ ...(service.requirements || {}) });
    setNewReqKey('');
    setNewReqLabel('');
    setNewReqOptions('');
    setModalError('');
    setIsRequirementsModalOpen(true);
  };

  const handleToggleRequirementRequired = (key) => {
    if (key === 'variacao') return;
    setCurrentRequirements(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        required: !prev[key]?.required
      }
    }));
  };

  const handleRemoveRequirement = (key) => {
    if (key === 'variacao') return;
    setCurrentRequirements(prev => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleAddNewRequirement = (e) => {
    e.preventDefault();
    if (!newReqKey.trim() || !newReqLabel.trim()) return;

    const safeKey = newReqKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    const optionsArray = newReqOptions
      ? newReqOptions.split(',').map(s => s.trim()).filter(Boolean)
      : ['Padrão'];

    setCurrentRequirements(prev => ({
      ...prev,
      [safeKey]: {
        label: newReqLabel,
        type: 'select',
        options: optionsArray,
        default: optionsArray[0],
        required: true
      }
    }));

    setNewReqKey('');
    setNewReqLabel('');
    setNewReqOptions('');
  };

  const handleSaveRequirements = async () => {
    if (!selectedService || isSaving) return;
    setModalError('');
    setIsSaving(true);
    try {
      await updateServiceRequirements(selectedService.id, currentRequirements);
      setIsRequirementsModalOpen(false);
    } catch (error) {
      setModalError(error.message || 'Erro ao salvar requisitos.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
              <Tag className="w-6 h-6 text-brand-navy" />
              Catálogo de Serviços & Definição de Requisitos
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Gerencie produtos gráficos e configure quais requisitos (campos de formulário) cada serviço exige.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreateService}
            className="px-4 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-dark text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Serviço</span>
          </button>
        </div>
      </div>

      {/* Services List */}
      {servicesLoading ? (
        <div role="status" className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          Carregando serviços do catálogo...
        </div>
      ) : servicesError ? (
        <div role="alert" className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3">
          <p className="text-xs font-bold text-rose-700">{servicesError}</p>
          <button
            type="button"
            onClick={reloadServices}
            className="px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold transition"
          >
            Tentar novamente
          </button>
        </div>
      ) : services.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-gray-800">Nenhum serviço cadastrado ainda.</p>
          <p className="text-xs text-gray-500">Clique em "Novo Serviço" para adicionar o primeiro item ao catálogo.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((service) => {
            const isInactive = service.inactive;
            const reqCount = Object.keys(service.requirements || {}).length;

            return (
              <div
                key={service.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm transition flex flex-col justify-between ${
                  isInactive ? 'opacity-60 border-gray-200 bg-gray-50' : 'border-gray-200/90 hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brand-navy bg-brand-navy/10 px-2 py-0.5 rounded-full">
                      {service.category}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isInactive ? 'bg-gray-200 text-gray-600' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {isInactive ? 'Inativo' : 'Ativo'}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-gray-900 mt-2 leading-snug">
                    {service.name}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                    {service.description}
                  </p>

                  {/* Price & Turnaround */}
                  <div className="mt-3 flex items-center justify-between text-xs py-2 border-y border-gray-100">
                    <span className="text-gray-500">Preço do tamanho P:</span>
                    <span className="font-bold text-emerald-700">
                      Tamanho P: {formatCurrency(service.priceFrom)} / {service.unit}
                    </span>
                  </div>

                  {/* Requirements Summary Badge */}
                  <div className="mt-2.5 flex items-center justify-between text-xs text-gray-600">
                    <span className="flex items-center gap-1 font-semibold text-gray-700">
                      <Sliders className="w-3.5 h-3.5 text-brand-cyan" />
                      Requisitos configurados:
                    </span>
                    <span className="font-bold text-brand-navy bg-gray-100 px-2 py-0.5 rounded">
                      {reqCount} campo(s)
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenRequirements(service)}
                    className="px-3 py-1.5 rounded-xl bg-brand-navy/10 hover:bg-brand-navy hover:text-white text-brand-navy font-bold text-xs transition flex items-center gap-1.5"
                    title="Configurar requisitos do formulário"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Configurar Requisitos</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditService(service)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                      title="Editar informações do serviço"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleServiceStatus(service.id).catch(() => {})}
                      className={`p-1.5 rounded-lg transition ${
                        isInactive
                          ? 'text-emerald-600 hover:bg-emerald-50'
                          : 'text-gray-400 hover:text-rose-600 hover:bg-rose-50'
                      }`}
                      title={isInactive ? 'Ativar serviço' : 'Desativar serviço'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: EDIT/CREATE SERVICE DETAILS */}
      <Modal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        title={selectedService ? 'Editar Serviço' : 'Cadastrar Novo Serviço'}
      >
        <form onSubmit={handleSaveService} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
              Nome do Serviço / Produto
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Wind Banner Pena Dupla Face"
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCategory = e.target.value;
                  setCategory(nextCategory);
                  if (!selectedService) {
                    setUnit(nextCategory === 'Banners & Lonas' || nextCategory === 'Comunicação Visual' ? '1 unidade' : '500 unidades');
                  }
                }}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                required
              >
                <option value="" disabled>Selecione uma categoria</option>
                <option value="Cartão de Visita">Cartão de Visita</option>
                <option value="Banners & Lonas">Banners & Lonas</option>
                <option value="Comunicação Visual">Comunicação Visual</option>
                <option value="Adesivos & Rótulos">Adesivos & Rótulos</option>
                <option value="Brindes & Copos">Brindes & Copos</option>
                <option value="Folhetos">Folhetos</option>
                <option value="Papelaria Corporativa">Papelaria Corporativa</option>
                <option value="Identificação & PVC">Identificação & PVC</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
                Prazo de Produção (Dias Úteis)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
              Unidade / Tiragem de Referência
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Ex: 500 unidades, 1 kit"
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
              Descrição Comercial
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
              URL da Imagem de Destaque
            </label>
            <input
              type="url"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
            />
          </div>

          <div className="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-gray-900">Tamanhos e custos deste serviço</h3>
                <p className="text-[11px] text-gray-600 mt-1">Defina as opções que o cliente poderá escolher e o material consumido em cada uma.</p>
              </div>
              <span className="text-[11px] font-bold text-cyan-900">O preço exibido no catálogo é calculado pelo tamanho P.</span>
            </div>
            <div className="space-y-3">
              {variants.map((variant, index) => (
                <div key={variant.name} className="rounded-xl border border-gray-200 bg-white p-3 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-black text-lg text-brand-navy">Tamanho {variant.name}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      ['width', 'Largura (cm)', 'number'], ['height', 'Altura (cm)', 'number'],
                      ['material', 'Material / insumo', 'text'], ['consumption', 'Consumo por peça', 'number'], ['unit', 'Unidade do consumo', 'text'],
                      ['unitCost', 'Custo por unidade (R$)', 'number']
                    ].map(([field, label, type]) => (
                      <label key={field} className="text-[10px] font-bold text-gray-600">{label}
                        <input type={type} min={['width', 'height', 'consumption', 'unitCost'].includes(field) ? '0.01' : undefined} step={type === 'number' ? '0.01' : undefined} value={variant[field]} onChange={(event) => setVariants((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: event.target.value } : item))} className="mt-1 w-full px-2.5 py-2 rounded-lg border border-gray-200 bg-gray-50 text-xs" required />
                      </label>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-500">Custo direto calculado: <strong className="text-gray-800">{formatCurrency(Number(variant.consumption || 0) * Number(variant.unitCost || 0))}</strong> por peça, antes da margem.</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
                Selo de Destaque (opcional)
              </label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="Ex: Mais Vendido, 24h"
                maxLength={80}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>

            <label className="flex items-center gap-2 pt-4 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={popular}
                onChange={(e) => setPopular(e.target.checked)}
                className="rounded text-brand-navy focus:ring-brand-cyan"
              />
              <span className="font-semibold text-gray-800">
                Destacar em Mais Vendidos na página inicial
              </span>
            </label>
          </div>

          {modalError && (
            <p role="alert" className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {modalError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsServiceModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark disabled:opacity-60 text-white text-xs font-bold shadow-sm"
            >
              {isSaving ? 'Salvando...' : 'Salvar Serviço'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: DEFINIR REQUISITOS DO SERVIÇO */}
      <Modal
        isOpen={isRequirementsModalOpen}
        onClose={() => setIsRequirementsModalOpen(false)}
        title={`Configurar Requisitos do Serviço: ${selectedService?.name}`}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-5 text-xs">
          <div className="bg-blue-50 text-blue-900 p-3.5 rounded-xl border border-blue-200">
            <p className="font-bold">Regra de Requisitos Dinâmicos:</p>
            <p className="text-[11px] text-blue-800 mt-0.5">
              Os campos habilitados abaixo definirão exatamente quais opções o cliente precisará preencher ao solicitar este serviço (ex: Banner exige largura/altura/lona; Cartão exige papel/cantos; etc.).
            </p>
          </div>

          {/* Current Requirements List */}
          <div className="space-y-3">
            <h4 className="font-bold uppercase tracking-wider text-gray-700 text-xs">
              Requisitos Atuais Habilitados
            </h4>

            {Object.entries(currentRequirements).map(([key, config]) => (
              <div
                key={key}
                className="p-3 bg-white rounded-xl border border-gray-200 flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={config.required !== false}
                    onChange={() => handleToggleRequirementRequired(key)}
                    disabled={key === 'variacao'}
                    className="rounded text-brand-navy focus:ring-brand-cyan"
                  />
                  <div>
                    <span className="font-bold text-gray-900 block">{config.label}</span>
                    <span className="text-[10px] text-gray-500 font-mono">
                      Tipo: {config.type} {config.options ? `• [${config.options.join(', ')}]` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    config.required !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {config.required !== false ? 'Obrigatório' : 'Opcional'}
                  </span>

                  {key !== 'variacao' && <button
                    type="button"
                    onClick={() => handleRemoveRequirement(key)}
                    className="p-1 text-gray-400 hover:text-rose-600 transition"
                    title="Remover requisito"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>}
                </div>
              </div>
            ))}
          </div>

          {/* Add New Requirement Form */}
          <form onSubmit={handleAddNewRequirement} className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-3">
            <h4 className="font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-brand-cyan" />
              <span>Adicionar Novo Requisito Customizado</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Identificador (sem espaço)</label>
                <input
                  type="text"
                  placeholder="ex: laminacao"
                  value={newReqKey}
                  onChange={(e) => setNewReqKey(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Nome de Exibição (Label)</label>
                <input
                  type="text"
                  placeholder="ex: Tipo de Laminação"
                  value={newReqLabel}
                  onChange={(e) => setNewReqLabel(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Opções (separadas por vírgula)</label>
                <input
                  type="text"
                  placeholder="ex: Fosca, Brilho, Holográfica"
                  value={newReqOptions}
                  onChange={(e) => setNewReqOptions(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-3 py-1.5 bg-gray-800 hover:bg-gray-900 text-white rounded-lg font-bold text-xs flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Requisito</span>
            </button>
          </form>

          {modalError && (
            <p role="alert" className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {modalError}
            </p>
          )}

          {/* Modal Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsRequirementsModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveRequirements}
              className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark disabled:opacity-60 text-white font-bold shadow-sm flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? 'Salvando...' : 'Salvar Configuração de Requisitos'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

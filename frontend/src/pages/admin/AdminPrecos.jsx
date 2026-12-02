import React, { useState } from 'react';
import { useCatalog } from '../../context/useApp';
import { DollarSign, Sliders, Save, Percent } from 'lucide-react';

export function AdminPrecos() {
  const { settings, settingsLoaded, settingsError, reloadSettings, updateSettings } = useCatalog();

  if (!settingsLoaded) {
    return (
      <div role="status" className="max-w-4xl mx-auto bg-white rounded-2xl border border-gray-200/90 p-8 text-center text-sm text-gray-500">
        Carregando configurações...
      </div>
    );
  }

  if (settingsError || !settings) {
    return (
      <div role="alert" className="max-w-4xl mx-auto bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3 shadow-sm">
        <p className="text-sm font-bold text-rose-700">
          {settingsError || 'Não foi possível carregar as configurações de preços e pagamento.'}
        </p>
        <button
          type="button"
          onClick={reloadSettings}
          className="px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold transition"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return <AdminPrecosForm key={JSON.stringify(settings)} settings={settings} updateSettings={updateSettings} />;
}

function AdminPrecosForm({ settings, updateSettings }) {
  const [markupPercentage, setMarkupPercentage] = useState(settings.markupPercentage ?? 45);
  const [pixKey, setPixKey] = useState(settings.pixKey ?? '');
  const [pixRecipient, setPixRecipient] = useState(settings.pixRecipient ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      await updateSettings({
        markupPercentage: Number(markupPercentage),
        squareMeterLonaRate: Number(settings.squareMeterLonaRate ?? 38),
        thousandCoucheRate: Number(settings.thousandCoucheRate ?? 48),
        uvVarnishFee: Number(settings.uvVarnishFee ?? 35),
        minUrgencyHours: Number(settings.minUrgencyHours ?? 24),
        freeFileCheck: Boolean(settings.freeFileCheck),
        pixKey: pixKey.trim(),
        pixRecipient: pixRecipient.trim()
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
              <DollarSign className="w-6 h-6 text-emerald-600" />
              Configuracao de Margem e Pagamento
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Defina a margem geral e os dados para recebimento via Pix.
            </p>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
            <Percent className="w-4 h-4" />
            <span>Margem Padrão: {markupPercentage}%</span>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Card 1: Margem de Lucro Geral */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-brand-navy" />
            <span>1. Margem de Lucro Padrão da Operação Gráfica</span>
          </h2>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-gray-600 font-semibold">Percentual de Margem Aplicada:</span>
              <span className="text-base font-black text-emerald-600">{markupPercentage}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={150}
              step={5}
              value={markupPercentage}
              onChange={(e) => setMarkupPercentage(e.target.value)}
              className="w-full accent-brand-navy h-2 bg-gray-200 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-gray-400 font-mono">
              <span>10% (Preço de Custo)</span>
              <span>45% (Equilibrado)</span>
              <span>150% (Alta Margem)</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-3">
          <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">Pagamento por Pix</h2>
          <p className="text-xs text-gray-500">O cliente verá esta chave e o valor do orçamento para fazer a transferência. A equipe precisa conferir o recebimento e confirmar o pagamento no sistema.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-gray-700">Chave Pix
              <input value={pixKey} onChange={(e) => setPixKey(e.target.value)} maxLength={200} className="mt-1 w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl" placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" />
            </label>
            <label className="text-xs font-semibold text-gray-700">Nome do recebedor
              <input value={pixRecipient} onChange={(e) => setPixRecipient(e.target.value)} maxLength={100} className="mt-1 w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl" placeholder="Nome que aparece no banco" />
            </label>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-3 rounded-xl bg-brand-navy hover:bg-brand-dark disabled:opacity-60 text-white font-black text-xs sm:text-sm shadow-md transition flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Salvando...' : 'Salvar Configurações de Margem e Pagamento'}</span>
          </button>
        </div>

      </form>
    </div>
  );
}

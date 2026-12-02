import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { serviceApi, settingsApi } from '../services/auth.js';
import { CatalogContext } from './contextRefs';
import { useToastActions } from './useApp';

export function CatalogProvider({ children }) {
  const { addToast } = useToastActions();

  const [servicesState, setServicesState] = useState({ loaded: false, items: [], error: '' });
  const [servicesReloadTick, setServicesReloadTick] = useState(0);

  const [settingsState, setSettingsState] = useState({ loaded: false, data: null, error: '' });
  const [settingsReloadTick, setSettingsReloadTick] = useState(0);

  const services = servicesState.items;
  const servicesLoading = !servicesState.loaded;
  const servicesError = servicesState.error;

  const settings = settingsState.data;
  const settingsLoaded = settingsState.loaded;
  const settingsError = settingsState.error;

  const reloadServices = useCallback(() => {
    setServicesState(prev => ({ ...prev, loaded: false, error: '' }));
    setServicesReloadTick(t => t + 1);
  }, []);

  const reloadSettings = useCallback(() => {
    setSettingsState(prev => ({ ...prev, loaded: false, error: '' }));
    setSettingsReloadTick(t => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    serviceApi.list()
      .then((items) => {
        if (active) setServicesState({ loaded: true, items, error: '' });
      })
      .catch((error) => {
        if (active) {
          setServicesState({
            loaded: true,
            items: [],
            error: error.message || 'Não foi possível carregar os serviços.'
          });
        }
      });
    return () => { active = false; };
  }, [servicesReloadTick]);

  useEffect(() => {
    let active = true;
    settingsApi.get()
      .then((data) => {
        if (active) setSettingsState({ loaded: true, data: data || null, error: '' });
      })
      .catch((error) => {
        if (active) {
          setSettingsState({
            loaded: true,
            data: null,
            error: error.message || 'Não foi possível carregar as configurações.'
          });
        }
      });
    return () => { active = false; };
  }, [settingsReloadTick]);

  const addService = useCallback((newService) => {
    return serviceApi.create(newService)
      .then((created) => {
        setServicesState(prev => ({ ...prev, items: [created, ...prev.items] }));
        addToast(`Serviço "${newService.name}" adicionado com sucesso!`, 'success');
        return created;
      })
      .catch((error) => {
        addToast(`Erro ao salvar no banco: ${error.message}`, 'error');
        throw error;
      });
  }, [addToast]);

  const updateService = useCallback((serviceId, patch) => {
    const current = services.find(s => s.id === serviceId);
    if (!current) return Promise.reject(new Error('Serviço não encontrado.'));
    const payload = { ...current, ...patch };
    return serviceApi.update(serviceId, payload)
      .then((updated) => {
        setServicesState(prev => ({
          ...prev,
          items: prev.items.map(s => (s.id === serviceId ? updated : s))
        }));
        addToast('Serviço atualizado com sucesso!', 'success');
        return updated;
      })
      .catch((error) => {
        addToast(`Erro ao atualizar no banco: ${error.message}`, 'error');
        throw error;
      });
  }, [services, addToast]);

  const toggleServiceStatus = useCallback((serviceId) => {
    const current = services.find(s => s.id === serviceId);
    if (!current) return Promise.resolve();
    return updateService(serviceId, { inactive: !current.inactive });
  }, [services, updateService]);

  const updateServiceRequirements = useCallback((serviceId, requirements) => {
    return updateService(serviceId, { requirements });
  }, [updateService]);

  const updateSettings = useCallback(async (newSettings) => {
    const merged = { ...(settings || {}), ...newSettings };
    const payload = {
      markupPercentage: Number(merged.markupPercentage),
      squareMeterLonaRate: Number(merged.squareMeterLonaRate),
      thousandCoucheRate: Number(merged.thousandCoucheRate),
      uvVarnishFee: Number(merged.uvVarnishFee),
      minUrgencyHours: parseInt(merged.minUrgencyHours, 10),
      freeFileCheck: Boolean(merged.freeFileCheck),
      storeAddress: String(merged.storeAddress ?? ''),
      whatsappNumber: String(merged.whatsappNumber ?? ''),
      contactEmail: String(merged.contactEmail ?? ''),
      pixKey: String(merged.pixKey ?? ''),
      pixRecipient: String(merged.pixRecipient ?? '')
    };
    try {
      const saved = await settingsApi.save(payload);
      setSettingsState({ loaded: true, data: saved, error: '' });
      serviceApi.list().then((items) => {
        setServicesState({ loaded: true, items, error: '' });
      }).catch(() => {});
      addToast('Configurações de preços e margens salvas com sucesso!', 'success');
      return saved;
    } catch (error) {
      addToast(error.message || 'Erro ao salvar configurações.', 'error');
      throw error;
    }
  }, [settings, addToast]);

  const value = useMemo(
    () => ({
      services,
      servicesLoading,
      servicesError,
      reloadServices,
      settings,
      settingsLoaded,
      settingsError,
      reloadSettings,
      addService,
      updateService,
      toggleServiceStatus,
      updateServiceRequirements,
      updateSettings
    }),
    [
      services,
      servicesLoading,
      servicesError,
      reloadServices,
      settings,
      settingsLoaded,
      settingsError,
      reloadSettings,
      addService,
      updateService,
      toggleServiceStatus,
      updateServiceRequirements,
      updateSettings
    ]
  );

  return (
    <CatalogContext.Provider value={value}>
      {children}
    </CatalogContext.Provider>
  );
}

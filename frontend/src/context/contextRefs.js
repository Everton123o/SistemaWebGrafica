import { createContext } from 'react';

export const ROLE_HOME_VIEW = {
  CLIENTE: 'home',
  RESPONSAVEL_GRAFICA: 'resp-dashboard',
  ADMINISTRADOR: 'admin-dashboard'
};

export const VALID_VIEWS = [
  'home', 'catalogo', 'novo-pedido', 'meus-pedidos', 'detalhes-pedido-cliente', 'carrinho',
  'resp-dashboard', 'resp-pedidos', 'resp-analise', 'resp-producao',
  'admin-dashboard', 'admin-usuarios', 'admin-clientes', 'admin-servicos', 'admin-precos',
  'login', 'cadastro'
];

export const getInitialView = (hashValue) => {
  const raw = hashValue !== undefined
    ? String(hashValue)
    : (typeof window !== 'undefined' ? window.location.hash : '');
  const hashView = raw.replace(/^#/, '');
  return VALID_VIEWS.includes(hashView) ? hashView : 'home';
};

export const serializeArtVersions = (versions = []) =>
  versions.map(({ previewUrl, ...rest }) => ({
    ...rest,
    ...(previewUrl && !String(previewUrl).startsWith('blob:') ? { previewUrl } : {})
  }));

export const ToastStateContext = createContext(null);
export const ToastActionsContext = createContext(null);
export const NavigationContext = createContext(null);
export const AuthContext = createContext(null);
export const CatalogContext = createContext(null);
export const OrderContext = createContext(null);
export const AdminContext = createContext(null);

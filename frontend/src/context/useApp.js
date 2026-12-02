import { useContext } from 'react';
import {
  ToastStateContext,
  ToastActionsContext,
  NavigationContext,
  AuthContext,
  CatalogContext,
  OrderContext,
  AdminContext
} from './contextRefs';

function useRequiredContext(context, hookName, providerName) {
  const value = useContext(context);
  if (!value) {
    throw new Error(`${hookName} must be used within a ${providerName}`);
  }
  return value;
}

export function useToast() {
  return useRequiredContext(ToastStateContext, 'useToast', 'ToastProvider');
}

export function useToastActions() {
  return useRequiredContext(ToastActionsContext, 'useToastActions', 'ToastProvider');
}

export function useNavigation() {
  return useRequiredContext(NavigationContext, 'useNavigation', 'NavigationProvider');
}

export function useAuth() {
  return useRequiredContext(AuthContext, 'useAuth', 'AuthProvider');
}

export function useCatalog() {
  return useRequiredContext(CatalogContext, 'useCatalog', 'CatalogProvider');
}

export function useOrders() {
  return useRequiredContext(OrderContext, 'useOrders', 'OrderProvider');
}

export function useAdmin() {
  return useRequiredContext(AdminContext, 'useAdmin', 'AdminProvider');
}

export function useApp() {
  const toast = useToast();
  const navigation = useNavigation();
  const auth = useAuth();
  const catalog = useCatalog();
  const orders = useOrders();
  const admin = useAdmin();

  return {
    ...auth,
    ...navigation,
    ...catalog,
    ...orders,
    ...admin,
    ...toast
  };
}

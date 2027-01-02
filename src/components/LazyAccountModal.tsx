import { lazy, Suspense } from 'react';
import { useAccount } from '../store/AccountContext';

const AccountModal = lazy(() => import('./AccountModal').then(module => ({ default: module.AccountModal })));

export function LazyAccountModal() {
  const account = useAccount();
  return account.showAccount ? <Suspense fallback={null}><AccountModal /></Suspense> : null;
}

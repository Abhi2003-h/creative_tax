import { useAppStore } from '../store/app.store';

export function useCompany() {
  const userId = useAppStore((s) => s.userId);
  const companyId = useAppStore((s) => s.companyId);
  const companyName = useAppStore((s) => s.companyName);
  const companyStateCode = useAppStore((s) => s.companyStateCode);
  const financialYearStart = useAppStore((s) => s.financialYearStart);

  return { userId, companyId, companyName, companyStateCode, financialYearStart };
}

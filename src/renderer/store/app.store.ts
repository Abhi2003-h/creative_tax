import { create } from 'zustand';

interface AppState {
  userId: string | null;
  username: string | null;
  fullName: string | null;
  role: string | null;
  companyId: string | null;
  companyName: string | null;
  companyStateCode: string | null;
  financialYearStart: string | null;
  licenseStatus: string | null;
  daysRemaining: number;
  isSyncing: boolean;

  setUser: (user: { id: string; username: string; fullName: string; role: string } | null) => void;
  setCompany: (company: { id: string; name: string; stateCode: string; financialYearStart: string } | null) => void;
  setLicenseStatus: (status: string, days: number) => void;
  setSyncing: (syncing: boolean) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  userId: null,
  username: null,
  fullName: null,
  role: null,
  companyId: null,
  companyName: null,
  companyStateCode: null,
  financialYearStart: null,
  licenseStatus: null,
  daysRemaining: 0,
  isSyncing: false,

  setUser: (user) => set(user ? {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
  } : {
    userId: null, username: null, fullName: null, role: null,
  }),

  setCompany: (company) => set(company ? {
    companyId: company.id,
    companyName: company.name,
    companyStateCode: company.stateCode,
    financialYearStart: company.financialYearStart,
  } : {
    companyId: null, companyName: null, companyStateCode: null, financialYearStart: null,
  }),

  setLicenseStatus: (status, days) => set({ licenseStatus: status, daysRemaining: days }),
  setSyncing: (syncing) => set({ isSyncing: syncing }),
  logout: () => set({
    userId: null, username: null, fullName: null, role: null,
    companyId: null, companyName: null, companyStateCode: null, financialYearStart: null,
  }),
}));

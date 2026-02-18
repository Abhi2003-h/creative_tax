import { create } from 'zustand';

interface CompanyState {
  companies: any[];
  selectedCompany: any | null;
  loading: boolean;

  loadCompanies: (userId: string) => Promise<void>;
  selectCompany: (userId: string, companyId: string) => Promise<void>;
  clearSelection: () => void;
}

export const useCompanyStore = create<CompanyState>((set) => ({
  companies: [],
  selectedCompany: null,
  loading: false,

  loadCompanies: async (userId: string) => {
    set({ loading: true });
    try {
      const companies = await window.api.getCompanyList(userId);
      set({ companies, loading: false });
    } catch (err) {
      set({ loading: false });
      console.error('Failed to load companies:', err);
    }
  },

  selectCompany: async (userId: string, companyId: string) => {
    try {
      const company = await window.api.openCompany(userId, companyId);
      set({ selectedCompany: company });
    } catch (err) {
      console.error('Failed to open company:', err);
    }
  },

  clearSelection: () => set({ selectedCompany: null }),
}));

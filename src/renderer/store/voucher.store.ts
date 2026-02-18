import { create } from 'zustand';

interface VoucherState {
  voucherTypes: any[];
  currentVouchers: any[];
  selectedVoucher: any | null;
  loading: boolean;

  loadVoucherTypes: (userId: string, companyId: string) => Promise<void>;
  loadVouchers: (userId: string, companyId: string, filters?: any) => Promise<void>;
  selectVoucher: (userId: string, companyId: string, voucherId: string) => Promise<void>;
  clearVouchers: () => void;
}

export const useVoucherStore = create<VoucherState>((set) => ({
  voucherTypes: [],
  currentVouchers: [],
  selectedVoucher: null,
  loading: false,

  loadVoucherTypes: async (userId, companyId) => {
    try {
      const types = await window.api.getVoucherTypes(userId, companyId);
      set({ voucherTypes: types });
    } catch (err) {
      console.error('Failed to load voucher types:', err);
    }
  },

  loadVouchers: async (userId, companyId, filters) => {
    set({ loading: true });
    try {
      const vouchers = await window.api.getVouchers(userId, companyId, filters);
      set({ currentVouchers: vouchers, loading: false });
    } catch (err) {
      set({ loading: false });
      console.error('Failed to load vouchers:', err);
    }
  },

  selectVoucher: async (userId, companyId, voucherId) => {
    try {
      const voucher = await window.api.getVoucherById(userId, companyId, voucherId);
      set({ selectedVoucher: voucher });
    } catch (err) {
      console.error('Failed to load voucher:', err);
    }
  },

  clearVouchers: () => set({ currentVouchers: [], selectedVoucher: null }),
}));

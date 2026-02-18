import { useEffect, useState } from 'react';
import { useAppStore } from '../store/app.store';

export function useTrialStatus() {
  const [checking, setChecking] = useState(true);
  const setLicenseStatus = useAppStore((s) => s.setLicenseStatus);
  const licenseStatus = useAppStore((s) => s.licenseStatus);
  const daysRemaining = useAppStore((s) => s.daysRemaining);
  const userId = useAppStore((s) => s.userId);

  useEffect(() => {
    async function check() {
      try {
        const result = await window.api.checkLicense(userId);
        setLicenseStatus(result.status, result.daysRemaining);
      } catch (err) {
        console.error('License check failed:', err);
      } finally {
        setChecking(false);
      }
    }
    check();
  }, [userId, setLicenseStatus]);

  return { checking, licenseStatus, daysRemaining };
}

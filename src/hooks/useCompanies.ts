import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getCompaniesApi } from '../generated/api/client';

export interface Company {
  id: number;
  name: string;
  address?: string;
  city?: string;
  phone?: string;
  logoUrl?: string;
  ntnNumber?: string;
  salesTaxRegistrationNo?: string;
  contactName?: string;
  contactEmail?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Type for API company response
interface ApiCompanyResponse {
  id?: number;
  name?: string;
  companyName?: string;
  address?: string;
  city?: string;
  phone?: string;
  logoUrl?: string;
  ntnNumber?: string;
  salesTaxRegistrationNo?: string;
  contactName?: string;
  contactEmail?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Type for API response wrapper
interface CompaniesApiResponse {
  data?: ApiCompanyResponse[] | { data?: ApiCompanyResponse[] };
}

// Helper function to map company data
const mapToCompany = (c: ApiCompanyResponse): Company => ({
  id: c.id ?? 0,
  name: c.name || c.companyName || '',
  address: c.address,
  city: c.city,
  phone: c.phone,
  logoUrl: c.logoUrl,
  ntnNumber: c.ntnNumber,
  salesTaxRegistrationNo: c.salesTaxRegistrationNo,
  contactName: c.contactName,
  contactEmail: c.contactEmail,
  isActive: c.isActive,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

// The session already contains the companies assigned to an employee.
export const useLoadCompanies = () => {
  const { user, companies } = useAuth();
  const role = user?.roleName?.toLowerCase();
  return useCallback(async (activeOnly?: boolean): Promise<Company[]> => {
    if (role !== 'admin' && role !== 'manager') return companies;
    const response = await getCompaniesApi().v1ApiCompaniesGet(activeOnly) as CompaniesApiResponse;
    const raw = response.data;
    const list = Array.isArray(raw) ? raw : raw?.data || [];
    return list.map(mapToCompany);
  }, [role, companies]);
};

export const useCompanies = (activeOnly: boolean = true) => {
  const fetchCompanies = useLoadCompanies();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCompanies(await fetchCompanies(activeOnly));
    } catch (err: unknown) {
      console.error('Error loading companies:', err);
      setError('Failed to load companies');
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  }, [fetchCompanies, activeOnly]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const refetch = useCallback(() => {
    loadCompanies();
  }, [loadCompanies]);

  return { companies, loading, error, refetch };
};

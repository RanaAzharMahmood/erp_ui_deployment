import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Grid,
  Snackbar,
  Alert,
} from '@mui/material';
import { Image as ImageIcon, Circle as CircleIcon } from '@mui/icons-material';
import PageHeader from '../../../components/common/PageHeader';
import FormSection from '../../../components/common/FormSection';
import StatusSelector from '../../../components/common/StatusSelector';
import DeleteCompanyDialog from '../../../components/companies/DeleteCompanyDialog';
import DangerZone from '../../../components/common/DangerZone';
import ActionButtons from '../../../components/common/ActionButtons';
import { CompanyFormFields, CompanyFormSkeleton, LogoUpload } from '../../../components/companies';
import { useCompanyForm } from '../../../hooks/useCompanyForm';
import { getCompaniesApi, getOpeningBalanceApi } from '../../../generated/api/client';
import type { Company as ApiCompany } from '../../../generated/api/api';
// import type { Status } from '../../../types/common.types';

// Type for company data (includes fields from both API and extended local fields)
// interface _LocalStorageCompany {
//   id: number;
//   companyName?: string;
//   name?: string;
//   ntnNumber?: string;
//   website?: string;
//   industry?: string;
//   salesTaxNumber?: string;
//   salesTaxRegistrationNo?: string;
//   companyEmail?: string;
//   address?: string;
//   contactName?: string;
//   contactEmail?: string;
//   contactPhone?: string;
//   phone?: string;
//   status?: Status;
//   logo?: string;
//   logoUrl?: string;
//   user?: string;
//   subscriptionEnd?: string;
//   isActive?: boolean;
// }

// Extended company data type that includes both API fields and extended local fields
type ExtendedCompanyData = ApiCompany & {
  companyName?: string;
  salesTaxNumber?: string;
  companyEmail?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  logo?: string;
  user?: string;
  subscriptionEnd?: string;
  financialYear?: string;
  fiscalYearStart?: string;
  fiscalYearEnd?: string;
  lockPeriod?: string;
  invoicePrefix?: string;
};

// Type for API response wrapper
interface CompanyApiResponse {
  data?: ExtendedCompanyData;
}

const UpdateCompanyPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [isLoading, setIsLoading] = useState(true);
  const [savedCompany, setSavedCompany] = useState<{ id: number; name: string; isActive: boolean } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const {
    formData,
    setFormData,
    logoPreview,
    setLogoPreview,
    isSubmitting,
    error,
    setError,
    successMessage,
    setSuccessMessage,
    fieldErrors,
    handleInputChange,
    handleStatusChange,
    handleLogoUpload,
    handleLogoRemove,
    handleSubmit,
    handleCancel,
  } = useCompanyForm({ mode: 'update', companyId: id });

  // Load company data from API on mount
  useEffect(() => {
    if (!id) {
      navigate('/companies');
      return;
    }

    const loadCompany = async () => {
      try {
        const companiesApi = getCompaniesApi();
        const response = await companiesApi.v1ApiCompaniesIdGet(Number(id));
        const jsonResponse = await response.json() as CompanyApiResponse;
        const company = jsonResponse?.data;

        if (!company) {
          navigate('/companies');
          return;
        }

        setSavedCompany({ id: Number(id), name: company.name || company.companyName || '', isActive: company.isActive !== false });
        setFormData({
          companyName: company.name || company.companyName || '',
          ntnNumber: company.ntnNumber || '',
          website: company.website || '',
          industry: company.industry || '',
          salesTaxNumber: company.salesTaxRegistrationNo || company.salesTaxNumber || '',
          companyEmail: company.email || company.companyEmail || '',
          address: company.address || '',
          contactName: company.contactName || '',
          contactEmail: company.contactEmail || '',
          contactPhone: company.phone || company.contactPhone || '',
          status: company.isActive === false ? 'Inactive' : 'Active',
          logo: company.logoUrl || company.logo || '',
          user: company.user || '',
          subscriptionEnd: company.subscriptionEnd || '',
          financialYear: company.financialYear || '',
          fiscalYearStart: company.fiscalYearStart
            ? new Date(company.fiscalYearStart).toISOString().slice(0, 10)
            : '',
          fiscalYearEnd: company.fiscalYearEnd
            ? new Date(company.fiscalYearEnd).toISOString().slice(0, 10)
            : '',
          lockPeriod: company.lockPeriod
            ? new Date(company.lockPeriod).toISOString().slice(0, 10)
            : '',
          invoicePrefix: company.invoicePrefix || '',
          openingAmount: '',
        });

        // Load opening amount from opening balance entries
        try {
          const obApi = getOpeningBalanceApi();
          const obResult = await obApi.getOpeningBalances(Number(id));
          const obData = obResult.data?.openingBalance;
          if (obData) {
            const cashLine = obData.lines.find((l: { accountCode: string }) => l.accountCode === '1010');
            if (cashLine && cashLine.debit > 0) {
              setFormData((prev) => ({ ...prev, openingAmount: String(cashLine.debit) }));
            }
          }
        } catch {
          // Non-critical — opening amount field just won't be pre-populated
        }

        if (company.logoUrl || company.logo) {
          setLogoPreview(company.logoUrl || company.logo || '');
        }

        setIsLoading(false);
      } catch (err: unknown) {
        console.error('Error loading company from API:', err);
        setError('Failed to load company data.');
        navigate('/companies');
      }
    };

    loadCompany();
  }, [id, navigate, setFormData, setLogoPreview, setError]);

  if (isLoading) {
    return <CompanyFormSkeleton />;
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <PageHeader title="Edit Company" showBackButton />

      <Grid container spacing={3}>
        {/* Left Column */}
        <Grid item xs={12} lg={8}>
          <CompanyFormFields
            formData={formData}
            fieldErrors={fieldErrors}
            onInputChange={handleInputChange}
          />
        </Grid>

        {/* Right Column */}
        <Grid item xs={12} lg={4}>
          {/* Company Logo */}
          <FormSection title="Company Logo" icon={<ImageIcon />} sx={{ mb: 3 }}>
            <LogoUpload
              logoPreview={logoPreview}
              onLogoUpload={handleLogoUpload}
              onLogoRemove={handleLogoRemove}
              showEditDelete
            />
          </FormSection>

          {/* Status */}
          <FormSection title="Status" icon={<CircleIcon />} sx={{ mb: 3 }}>
            <StatusSelector value={formData.status} onChange={handleStatusChange} />
          </FormSection>

          {/* Action Buttons */}
          <ActionButtons
            onCancel={handleCancel}
            onSubmit={handleSubmit}
            submitLabel="Save Changes"
            isSubmitting={isSubmitting}
          />

          {/* Danger Zone */}
          <Box sx={{ mt: 3 }}>
            <DangerZone
              onDelete={() => setDeleteDialogOpen(true)}
              itemName="company"
            />
          </Box>
        </Grid>
      </Grid>

      {deleteDialogOpen && savedCompany && (
        <DeleteCompanyDialog
          company={savedCompany}
          onClose={() => setDeleteDialogOpen(false)}
          onComplete={result => {
            setDeleteDialogOpen(false);
            if (result === 'deleted') {
              navigate('/companies');
            } else {
              setSavedCompany({ ...savedCompany, isActive: false });
              setFormData(prev => ({ ...prev, status: 'Inactive' }));
              setSuccessMessage('Company set inactive');
            }
          }}
        />
      )}

      {/* Success Snackbar */}
      <Snackbar
        open={!!successMessage}
        autoHideDuration={4000}
        onClose={() => setSuccessMessage('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={() => setSuccessMessage('')} severity="success" sx={{ width: '100%' }}>
          {successMessage}
        </Alert>
      </Snackbar>

      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={() => setError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={() => setError('')} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default UpdateCompanyPage;

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  IconButton,
  Chip,
  Typography,
  Button,
  TextField,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Popover,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  FileDownload as FileDownloadIcon,
} from '@mui/icons-material';
import TableSkeleton from '../../../components/common/TableSkeleton';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { exportToCsv } from '../../../utils/csvExport';
import { COLORS } from '../../../constants/colors';

import { otherPaymentsApi } from '../../../services/api/moneyDocuments';
import { submissionMessage } from '../../../utils/submissionMessage';
import { useCompany } from '../../../contexts/CompanyContext';
import { useAuth } from '../../../contexts/AuthContext';

interface OtherPayment {
  id: string;
  companyId?: number;
  companyName: string;
  number: string;
  date: string;
  reference: string;
  contactName: string;
  totalAmount: number;
  status: 'draft' | 'approved' | 'paid' | 'void';
  createdAt: string;
}

type Order = 'asc' | 'desc';
type OtherPaymentOrderBy = 'companyName' | 'number' | 'date' | 'reference' | 'contactName' | 'totalAmount' | 'status';

const OtherPaymentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [payments, setPayments] = useState<OtherPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAnchorEl, setFilterAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [filters, setFilters] = useState({
    company: '',
    dateFrom: '',
    dateTo: '',
    number: '',
    reference: '',
    contactName: '',
    status: '',
  });
  const [action, setAction] = useState<{ id: string; number: string; type: 'approve' | 'pay' | 'void' | 'delete' } | null>(null);

  // Sorting state
  const [orderBy, setOrderBy] = useState<OtherPaymentOrderBy>('date');
  const [order, setOrder] = useState<Order>('desc');

  const { selectedCompany } = useCompany();
  const { user, hasPermission } = useAuth();
  const can = (verb: string) => user?.roleName.toLowerCase() === 'admin' || hasPermission(verb + '_other_payments');
  const companyId = user?.roleName.toLowerCase() === 'admin' ? undefined : selectedCompany?.id;
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    setPayments([]);
    otherPaymentsApi.list(companyId).then(rows => {
      if (current) setPayments(rows.map(p => ({
        id: String(p.id), number: p.paymentNumber, companyName: p.companyName ?? '',
        companyId: p.companyId, date: p.date.slice(0, 10), reference: p.reference ?? '',
        contactName: p.payeeName, totalAmount: Number(p.amount), status: p.status, createdAt: p.createdAt,
      })));
    }).catch(err => { if (current) setError(err.message || 'Failed to load payments'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [companyId]);

  // Handle sort
  const handleSort = useCallback((property: OtherPaymentOrderBy) => {
    setOrder((prevOrder) => (orderBy === property && prevOrder === 'asc' ? 'desc' : 'asc'));
    setOrderBy(property);
  }, [orderBy]);

  // Filter and sort payments
  const filteredPayments = useMemo(() => {
    const filtered = payments.filter((payment) => {
      const matchesSearch =
        !searchTerm ||
        payment.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.reference.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCompany = !filters.company || payment.companyName === filters.company;
      const matchesStatus = !filters.status || payment.status === filters.status;
      const matchesReference = !filters.reference || payment.reference === filters.reference;
      const matchesContactName = !filters.contactName || payment.contactName === filters.contactName;

      return matchesSearch && matchesCompany && matchesStatus && matchesReference && matchesContactName &&
        (!filters.number || payment.number.includes(filters.number)) &&
        (!filters.dateFrom || payment.date >= filters.dateFrom) && (!filters.dateTo || payment.date <= filters.dateTo);
    });

    // Sort the filtered payments
    const sortedPayments = [...filtered].sort((a, b) => {
      let aValue: string | number = '';
      let bValue: string | number = '';

      switch (orderBy) {
        case 'companyName':
          aValue = a.companyName || '';
          bValue = b.companyName || '';
          break;
        case 'number':
          aValue = a.number || '';
          bValue = b.number || '';
          break;
        case 'date':
          aValue = new Date(a.date).getTime();
          bValue = new Date(b.date).getTime();
          break;
        case 'reference':
          aValue = a.reference || '';
          bValue = b.reference || '';
          break;
        case 'contactName':
          aValue = a.contactName || '';
          bValue = b.contactName || '';
          break;
        case 'totalAmount':
          aValue = a.totalAmount;
          bValue = b.totalAmount;
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        default:
          return 0;
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return order === 'asc'
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      if (order === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      }
      return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
    });

    return sortedPayments;
  }, [payments, searchTerm, filters, orderBy, order]);

  const handleAddPayment = useCallback(() => {
    navigate('/account/other-payments/add');
  }, [navigate]);

  const handleEditPayment = useCallback((id: string) => {
    navigate(`/account/other-payments/update/${id}`);
  }, [navigate]);

  const confirmAction = async () => {
    if (!action) return;
    setAction(null);
    setError('');
    try {
      if (action.type === 'delete') {
        const response = await otherPaymentsApi.remove(Number(action.id));
        if (!response.requiresApproval) setPayments(rows => rows.filter(p => p.id !== action.id));
        setNotice(submissionMessage(response, 'Payment deleted'));
      } else {
        const { data } = await otherPaymentsApi.transition(Number(action.id), action.type);
        setPayments(rows => rows.map(p => p.id === action.id ? { ...p, status: data.status } : p));
        setNotice(`Payment ${data.paymentNumber} is ${data.status}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update payment');
    }
  };

  const handleFilterClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setFilterAnchorEl(event.currentTarget);
  };

  const handleFilterClose = () => {
    setFilterAnchorEl(null);
  };

  const handleClearFilters = () => {
    setFilters({
      company: '',
      dateFrom: '',
      dateTo: '',
      number: '',
      reference: '',
      contactName: '',
      status: '',
    });
  };

  const filterOpen = Boolean(filterAnchorEl);

  // Get unique values for filters
  const companyNames = useMemo(() => {
    const names = new Set(payments.map((p) => p.companyName).filter(Boolean));
    return Array.from(names);
  }, [payments]);

  const references = useMemo(() => {
    const refs = new Set(payments.map((p) => p.reference).filter(Boolean));
    return Array.from(refs);
  }, [payments]);

  const contactNames = useMemo(() => {
    const names = new Set(payments.map((p) => p.contactName).filter(Boolean));
    return Array.from(names);
  }, [payments]);

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>Other Payments</Typography>
        <Table>
          <TableBody>
            <TableSkeleton rows={5} columns={7} />
          </TableBody>
        </Table>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      {/* Toolbar */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, gap: 2, border: '1px solid #E0E0E0', borderRadius: '12px', bgcolor: '#FFFFFF', px: 2, height: 70 }}>
        <Button
          variant="outlined"
          startIcon={<FilterIcon />}
          onClick={handleFilterClick}
          sx={{
            borderColor: '#E5E7EB',
            color: '#374151',
            textTransform: 'none',
          }}
        >
          Filter
        </Button>

        <TextField
          placeholder="Search"
          size="small"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: '#9CA3AF' }} />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: 200, '& .MuiOutlinedInput-root': { bgcolor: 'white' } }}
        />

        <Box sx={{ flexGrow: 1 }} />

        <Button
          variant="outlined"
          startIcon={<FileDownloadIcon />}
          onClick={() => exportToCsv('other-payments', filteredPayments, [
            { header: 'Company', value: 'companyName' },
            { header: 'Number', value: 'number' },
            { header: 'Date', value: 'date' },
            { header: 'Reference', value: 'reference' },
            { header: 'Contact Name', value: 'contactName' },
            { header: 'Total Amount', value: 'totalAmount' },
            { header: 'Status', value: 'status' },
          ])}
          sx={{
            borderColor: '#10B981',
            color: '#10B981',
            textTransform: 'none',
            '&:hover': { borderColor: '#059669', bgcolor: 'rgba(16, 185, 129, 0.04)' },
          }}
        >
          Export to CSV
        </Button>

        {can('create') && <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddPayment}
          sx={{
            bgcolor: '#FF6B35',
            textTransform: 'none',
            '&:hover': { bgcolor: '#E55A2B' },
          }}
        >
          Add Payments
        </Button>}
      </Box>

      {/* Filter Popover */}
      <Popover
        open={filterOpen}
        anchorEl={filterAnchorEl}
        onClose={handleFilterClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box sx={{ p: 2, width: 350, bgcolor: '#F8FAFC', borderRadius: '12px' }}>
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Company</InputLabel>
            <Select
              value={filters.company}
              onChange={(e) => setFilters({ ...filters, company: e.target.value })}
              label="Company"
            >
              <MenuItem value="">ERP</MenuItem>
              {companyNames.map((name) => (
                <MenuItem key={name} value={name}>{name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <TextField
              label="Date Range To"
              type="date"
              size="small"
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              InputLabelProps={{ shrink: true }}
              sx={{ flex: 1 }}
            />
            <TextField
              label="From"
              type="date"
              size="small"
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              InputLabelProps={{ shrink: true }}
              sx={{ flex: 1 }}
            />
          </Box>

          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Number</InputLabel>
            <Select
              value={filters.number}
              onChange={(e) => setFilters({ ...filters, number: e.target.value })}
              label="Number"
            >
              <MenuItem value="">All</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Reference</InputLabel>
            <Select
              value={filters.reference}
              onChange={(e) => setFilters({ ...filters, reference: e.target.value })}
              label="Reference"
            >
              <MenuItem value="">All</MenuItem>
              {references.map((ref) => (
                <MenuItem key={ref} value={ref}>{ref}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Contact Name</InputLabel>
            <Select
              value={filters.contactName}
              onChange={(e) => setFilters({ ...filters, contactName: e.target.value })}
              label="Contact Name"
            >
              <MenuItem value="">All</MenuItem>
              {contactNames.map((name) => (
                <MenuItem key={name} value={name}>{name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              label="Status"
            >
              <MenuItem value="">All</MenuItem>
              {['draft', 'approved', 'paid', 'void'].map(status => <MenuItem key={status} value={status}>{status}</MenuItem>)}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<FilterIcon />}
              sx={{
                borderColor: '#10B981',
                color: '#10B981',
                textTransform: 'none',
              }}
            >
              Save Filter
            </Button>
            <Button
              variant="text"
              size="small"
              onClick={handleClearFilters}
              sx={{ color: '#6B7280', textTransform: 'none' }}
            >
              Clear Filter
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={handleFilterClose}
              sx={{
                bgcolor: '#FF6B35',
                textTransform: 'none',
                '&:hover': { bgcolor: '#E55A2B' },
              }}
            >
              Apply Filter
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* Table */}
      <Box sx={{ border: '1px solid #E0E0E0', borderRadius: '12px', overflow: 'hidden', bgcolor: '#FFFFFF' }}>
        <TableContainer>
          <Table aria-label="Other payments list">
            <TableHead>
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'companyName' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'companyName'}
                    direction={orderBy === 'companyName' ? order : 'asc'}
                    onClick={() => handleSort('companyName')}
                  >
                    Company
                  </TableSortLabel>
                </TableCell>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'number' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'number'}
                    direction={orderBy === 'number' ? order : 'asc'}
                    onClick={() => handleSort('number')}
                  >
                    Number
                  </TableSortLabel>
                </TableCell>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'date' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'date'}
                    direction={orderBy === 'date' ? order : 'asc'}
                    onClick={() => handleSort('date')}
                  >
                    Date
                  </TableSortLabel>
                </TableCell>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'reference' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'reference'}
                    direction={orderBy === 'reference' ? order : 'asc'}
                    onClick={() => handleSort('reference')}
                  >
                    Reference
                  </TableSortLabel>
                </TableCell>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'contactName' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'contactName'}
                    direction={orderBy === 'contactName' ? order : 'asc'}
                    onClick={() => handleSort('contactName')}
                  >
                    Contact Name
                  </TableSortLabel>
                </TableCell>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'totalAmount' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'totalAmount'}
                    direction={orderBy === 'totalAmount' ? order : 'asc'}
                    onClick={() => handleSort('totalAmount')}
                  >
                    Total Amount
                  </TableSortLabel>
                </TableCell>
                <TableCell
                  scope="col"
                  sx={{ fontWeight: 600, color: '#374151' }}
                  aria-sort={orderBy === 'status' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <TableSortLabel
                    active={orderBy === 'status'}
                    direction={orderBy === 'status' ? order : 'asc'}
                    onClick={() => handleSort('status')}
                  >
                    Status
                  </TableSortLabel>
                </TableCell>
                <TableCell scope="col" sx={{ fontWeight: 600, color: '#374151' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredPayments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                    <Typography color="text.secondary">
                      No payments found.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredPayments.map((payment) => (
                  <TableRow key={payment.id} hover>
                    <TableCell>{payment.companyName}</TableCell>
                    <TableCell>{payment.number}</TableCell>
                    <TableCell>{payment.date}</TableCell>
                    <TableCell>{payment.reference}</TableCell>
                    <TableCell>{payment.contactName}</TableCell>
                    <TableCell>{payment.totalAmount.toFixed(2)} PKR</TableCell>
                    <TableCell>
                      <Chip
                        label={payment.status}
                        size="small"
                        color={payment.status === 'paid' ? 'success' : payment.status === 'void' ? 'error' : 'default'}
                      />
                    </TableCell>
                    <TableCell>
                      {payment.status === 'draft' && can('approve') &&
                        <Button size="small" onClick={() => setAction({ ...payment, type: 'approve' })}>Approve</Button>}
                      {payment.status === 'approved' && can('pay') &&
                        <Button size="small" onClick={() => setAction({ ...payment, type: 'pay' })}>Mark paid</Button>}
                      {['approved', 'paid'].includes(payment.status) && can('void') &&
                        <Button size="small" color="error" onClick={() => setAction({ ...payment, type: 'void' })}>Void</Button>}
                      {payment.status === 'draft' && can('edit') && <IconButton
                        size="small"
                        onClick={() => handleEditPayment(payment.id)}
                        sx={{ color: '#10B981' }}
                        aria-label={`Edit payment ${payment.number}`}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>}
                      {['draft', 'void'].includes(payment.status) && can('delete') && <IconButton
                        size="small"
                        onClick={() => setAction({ ...payment, type: 'delete' })}
                        sx={{ color: COLORS.error }}
                        aria-label={`Delete payment ${payment.number}`}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <ConfirmDialog
        open={Boolean(action)}
        title={{ approve: 'Approve payment', pay: 'Mark payment paid', void: 'Void payment', delete: 'Delete payment' }[action?.type ?? 'delete']}
        message={`Confirm this action for payment ${action?.number ?? ''}?`}
        confirmText="Confirm" cancelText="Cancel"
        confirmColor={action?.type === 'delete' || action?.type === 'void' ? 'error' : 'primary'}
        onConfirm={confirmAction}
        onCancel={() => setAction(null)}
      />
    </Box>
  );
};

export default OtherPaymentsListPage;

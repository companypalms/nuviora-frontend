import React, { useEffect, useState } from 'react';
import {
    Box,
    Typography,
    Grid,
    Card,
    CardContent,
    CardActions,
    Button,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Switch,
    FormControlLabel,
    Stack,
    Tooltip,
    Divider,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Autocomplete,
    Chip,
    Alert,
} from '@mui/material';
import {
    AddRounded,
    EditRounded,
    DeleteRounded,
    AccountBalanceRounded,
    AccountBalanceWalletRounded,
    PaymentRounded,
    ContactlessRounded,
    SavingsRounded,
    CheckCircleRounded,
    CancelRounded,
    CopyAllRounded
} from '@mui/icons-material';
import { PageLayout } from '../../components/ui/SectionTabsPage';
import { DescripcionDeVista } from '../../components/ui/content/DescripcionDeVista';
import { request } from '../../common/request';
import { IResponse } from '../../interfaces/response-type';
import { ICompanyAccount, ICompanyAccountDetail, ICompanyAccountOptions } from '../../interfaces/company-account.types';
import { Loading } from '../../components/ui/content/Loading';
import { toast } from 'react-toastify';
import { useValidateSession } from '../../hooks/useValidateSession';
import { fmtMoney } from '../../lib/money';
import { PAGO_MOVIL_KIND } from '../../lib/paymentAccount';
import { MoveOrdersDialog } from '../../components/company-accounts/MoveOrdersDialog';

const ICON_OPTIONS = [
    { label: 'Banco', value: 'AccountBalanceRounded', icon: <AccountBalanceRounded /> },
    { label: 'Billetera', value: 'AccountBalanceWalletRounded', icon: <AccountBalanceWalletRounded /> },
    { label: 'Pago/Tarjeta', value: 'PaymentRounded', icon: <PaymentRounded /> },
    { label: 'Sin contacto', value: 'ContactlessRounded', icon: <ContactlessRounded /> },
    { label: 'Ahorros', value: 'SavingsRounded', icon: <SavingsRounded /> },
];

const IconRenderer = ({ iconName, color = 'inherit' }: { iconName: string | null, color?: any }) => {
    switch (iconName) {
        case 'AccountBalanceRounded': return <AccountBalanceRounded color={color} />;
        case 'AccountBalanceWalletRounded': return <AccountBalanceWalletRounded color={color} />;
        case 'PaymentRounded': return <PaymentRounded color={color} />;
        case 'ContactlessRounded': return <ContactlessRounded color={color} />;
        case 'SavingsRounded': return <SavingsRounded color={color} />;
        default: return <PaymentRounded color={color} />;
    }
};

export const CompanyAccounts: React.FC<{ isEmbedded?: boolean }> = ({ isEmbedded }) => {
    const { loadingSession, isValid, user } = useValidateSession();
    const isAdmin = user.role?.description === 'Admin';
    const [accounts, setAccounts] = useState<ICompanyAccount[]>([]);
    const [loading, setLoading] = useState(false);
    // Plan «.236» (dinero-17): la cuenta de pago móvil desactivada cuyas órdenes abiertas se pasan a otra (solo el Admin)
    const [moving, setMoving] = useState<ICompanyAccount | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedAccount, setSelectedAccount] = useState<ICompanyAccount | null>(null);

    // Documento de Fran (Módulo 1, §2): método, moneda y extracto de cada cuenta
    const [options, setOptions] = useState<ICompanyAccountOptions>({ methods: {}, currencies: [], sources: [] });

    // Form states
    const [formData, setFormData] = useState({
        name: '',
        icon: 'AccountBalanceRounded',
        method: '',
        currency: '',
        statement_source_name: '',
        is_active: true,
        takes_orders: true,
        details: [{ label: '', value: '' }] as ICompanyAccountDetail[]
    });

    useEffect(() => {
        if (isValid) {
            loadAccounts();
            loadOptions();
        }
    }, [isValid]);

    const loadOptions = async () => {
        try {
            const { status, response }: IResponse = await request('/company-accounts-options', 'GET');
            if (status) setOptions(await response.json());
        } catch (error) {
            console.error(error);
        }
    };

    const loadAccounts = async () => {
        setLoading(true);
        try {
            const { status, response }: IResponse = await request('/company-accounts', 'GET');
            if (status) {
                const data = await response.json();
                setAccounts(data);
            }
        } catch (error) {
            console.error(error);
            toast.error('Error al cargar las cuentas');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenDialog = (account: ICompanyAccount | null = null) => {
        if (account) {
            setSelectedAccount(account);
            setFormData({
                name: account.name,
                icon: account.icon || 'AccountBalanceRounded',
                method: account.method ?? '',
                currency: account.currency ?? '',
                statement_source_name: account.statement_source_name ?? '',
                is_active: account.is_active,
                takes_orders: account.takes_orders ?? true,
                details: account.details && account.details.length > 0 ? [...account.details] : [{ label: '', value: '' }]
            });
        } else {
            setSelectedAccount(null);
            setFormData({
                name: '',
                icon: 'AccountBalanceRounded',
                method: '',
                currency: '',
                statement_source_name: '',
                is_active: true,
                takes_orders: true,
                details: [{ label: '', value: '' }]
            });
        }
        setDialogOpen(true);
    };

    const handleCloseDialog = () => {
        setDialogOpen(false);
        setSelectedAccount(null);
    };

    const handleAddDetail = () => {
        setFormData({ ...formData, details: [...formData.details, { label: '', value: '' }] });
    };

    const handleRemoveDetail = (index: number) => {
        const newDetails = formData.details.filter((_, i) => i !== index);
        setFormData({ ...formData, details: newDetails.length > 0 ? newDetails : [{ label: '', value: '' }] });
    };

    const handleDetailChange = (index: number, field: 'label' | 'value', value: string) => {
        const newDetails = [...formData.details];
        newDetails[index][field] = value;
        setFormData({ ...formData, details: newDetails });
    };

    const handleSave = async () => {
        if (!formData.name.trim()) {
            toast.error('El nombre es obligatorio');
            return;
        }

        const filteredDetails = formData.details.filter(d => d.label.trim() && d.value.trim());

        const payload = {
            ...formData,
            method: formData.method || null,
            currency: formData.currency || null,
            statement_source_name: formData.statement_source_name.trim() || null,
            details: filteredDetails
        };

        const method = selectedAccount ? 'PUT' : 'POST';
        const url = selectedAccount ? `/company-accounts/${selectedAccount.id}` : '/company-accounts';

        setLoading(true);
        try {
            const { status, response }: IResponse = await request(url, method, payload as any);
            // Plan «.236»: solo 200 (o 201 al crear) es éxito; un 403 o un 422 dicen su motivo
            const json = await response.json().catch(() => ({}));
            if (status === 200 || status === 201) {
                toast.success(selectedAccount ? 'Cuenta actualizada' : 'Cuenta creada');
                handleCloseDialog();
                loadAccounts();
                offerMove(json);
            } else {
                toast.error(json.message ?? 'Error al guardar la cuenta');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error al conectar con el servidor');
        } finally {
            setLoading(false);
        }
    };

    // Plan «.236» (datos-2): solo el Admin, y solo una cuenta que nunca recibió pagos (el servidor lo revisa otra vez)
    const handleDelete = async (account: ICompanyAccount) => {
        if (!window.confirm(`¿Borrar «${account.name}»? Nunca recibió pagos: no se pierde nada.`)) return;

        setLoading(true);
        try {
            const { status, response }: IResponse = await request(`/company-accounts/${account.id}`, 'DELETE');
            if (status === 204) {
                toast.success('Cuenta eliminada');
                loadAccounts();
            } else {
                const json = await response.json().catch(() => ({}));
                toast.error(json.message ?? 'No se pudo borrar la cuenta');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error al eliminar la cuenta');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Plan «.236» (dinero-17): al desactivar una cuenta de pago móvil que tienen órdenes abiertas, el Admin puede pasarlas a otra
     * cuenta en el momento (la ventana). Si elige «Ahora no», queda el botón en la tarjeta y la tarea en «Tu día».
     */
    const offerMove = (saved: Partial<ICompanyAccount>) => {
        if (isAdmin && saved.method === PAGO_MOVIL_KIND && saved.is_active === false && (saved.open_orders ?? 0) > 0) {
            setMoving(saved as ICompanyAccount);
        }
    };

    const handleToggleActive = async (account: ICompanyAccount) => {
        try {
            const { status, response }: IResponse = await request(`/company-accounts/${account.id}`, 'PUT', {
                ...account,
                is_active: !account.is_active
            } as any);
            const json = await response.json().catch(() => ({}));
            if (status === 200) {
                loadAccounts();
                offerMove(json);
            } else {
                toast.error(json.message ?? 'No se pudo cambiar la cuenta');
            }
        } catch (error) {
            console.error(error);
        }
    };

    // .60: pausar una cuenta de pago móvil (no recibe órdenes nuevas; las que ya la tienen se quedan con ella)
    const handleToggleTakes = async (account: ICompanyAccount) => {
        try {
            const { status, response }: IResponse = await request(`/company-accounts/${account.id}`, 'PUT', {
                takes_orders: !(account.takes_orders ?? true)
            });
            if (status === 200) {
                loadAccounts();
            } else {
                const json = await response.json().catch(() => ({}));
                toast.error(json.message ?? 'No se pudo cambiar la cuenta');
            }
        } catch (error) {
            console.error(error);
        }
    };

    const pagoMovil = accounts.filter((a) => a.method === PAGO_MOVIL_KIND);
    const receiving = pagoMovil.filter((a) => a.is_active && a.takes_orders !== false);

    if (loadingSession || !isValid || !user.token) return <Loading />;

    return (
        <PageLayout isEmbedded={isEmbedded}>
            <Box sx={{ p: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 4 }}>
                    <Box sx={{ flex: 1 }}>
                        <DescripcionDeVista
                            title="Cuentas de la Empresa"
                            description="Gestiona los métodos de pago y cuentas bancarias que se muestran a los clientes."
                        />
                    </Box>
                    <Button
                        variant="contained"
                        startIcon={<AddRounded />}
                        onClick={() => handleOpenDialog()}
                        sx={{
                            borderRadius: 3,
                            px: 3,
                            py: 1.5,
                            textTransform: 'none',
                            fontWeight: 'bold',
                            boxShadow: 3,
                            height: 'fit-content'
                        }}
                    >
                        Nueva Cuenta
                    </Button>
                </Stack>

                {pagoMovil.length > 0 && (
                    <Alert severity={receiving.length === 0 ? 'warning' : 'info'} sx={{ mb: 3, borderRadius: 3 }}>
                        {receiving.length === 0
                            ? 'Ninguna cuenta de pago móvil está recibiendo órdenes: las órdenes nuevas con pago móvil quedan sin cuenta. Activa o reanuda al menos una.'
                            : <>Pago móvil: cada orden con pago móvil recibe <b>una</b> de tus {receiving.length} cuentas que reciben órdenes, la que menos bolívares lleva hoy. La agencia la ve al final de la plantilla y la vendedora en la orden. Para que una deje de recibir (por ejemplo, si llega al límite), apaga "Recibe órdenes": las órdenes que ya la tienen se quedan con ella. Si la desactivas, nadie más que el Admin ve sus datos y puedes pasar sus órdenes abiertas a otra cuenta.</>}
                    </Alert>
                )}

                {loading && accounts.length === 0 ? (
                    <Loading />
                ) : (
                    <Grid container spacing={3}>
                        {accounts.map((account) => (
                            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={account.id}>
                                <Card
                                    sx={{
                                        borderRadius: 4,
                                        transition: 'all 0.3s ease',
                                        '&:hover': {
                                            transform: 'translateY(-4px)',
                                            boxShadow: 6
                                        },
                                        opacity: account.is_active ? 1 : 0.7,
                                        border: '1px solid',
                                        borderColor: 'divider'
                                    }}
                                >
                                    <CardContent>
                                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }}>
                                            <Stack direction="row" spacing={1.5} alignItems="center">
                                                <Box sx={{
                                                    p: 1.5,
                                                    borderRadius: 3,
                                                    bgcolor: account.is_active ? 'primary.main' : 'action.disabledBackground',
                                                    color: 'white',
                                                    display: 'flex'
                                                }}>
                                                    <IconRenderer iconName={account.icon} />
                                                </Box>
                                                <Box>
                                                    <Typography variant="h6" fontWeight="bold">
                                                        {account.name}
                                                    </Typography>
                                                    {account.method && (
                                                        <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, flexWrap: 'wrap', rowGap: 0.5 }}>
                                                            <Chip size="small" variant="outlined" label={options.methods[account.method] ?? account.method} />
                                                            {account.currency && <Chip size="small" variant="outlined" label={account.currency} />}
                                                            {account.statement_source_name && <Chip size="small" variant="outlined" label={`Extracto: ${account.statement_source_name}`} />}
                                                            {account.method === PAGO_MOVIL_KIND && account.takes_orders === false && <Chip size="small" color="warning" label="Pausada" />}
                                                        </Stack>
                                                    )}
                                                </Box>
                                            </Stack>
                                            <Tooltip title={account.is_active ? "Activo" : "Inactivo"}>
                                                <Switch
                                                    checked={account.is_active}
                                                    onChange={() => handleToggleActive(account)}
                                                    color="success"
                                                />
                                            </Tooltip>
                                        </Stack>

                                        {account.method === PAGO_MOVIL_KIND && (
                                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5, p: 1, borderRadius: 2, bgcolor: 'action.hover' }}>
                                                <Typography variant="body2">
                                                    {account.today ? <>Hoy: <b>{account.today.orders}</b> {account.today.orders === 1 ? 'orden' : 'órdenes'} · <b>{fmtMoney(account.today.bs, 'VES')}</b></> : 'Pago móvil'}
                                                </Typography>
                                                <FormControlLabel
                                                    sx={{ mr: 0 }}
                                                    control={<Switch size="small" checked={account.takes_orders !== false} disabled={!account.is_active} onChange={() => handleToggleTakes(account)} />}
                                                    label={<Typography variant="caption">Recibe órdenes</Typography>}
                                                />
                                            </Stack>
                                        )}

                                        {/* Plan «.236» (dinero-17): la desactivada que todavía tienen órdenes abiertas */}
                                        {account.method === PAGO_MOVIL_KIND && !account.is_active && (account.open_orders ?? 0) > 0 && (
                                            <Box sx={{ mt: 1.5 }}>
                                                <Stack direction="row" spacing={1} alignItems="flex-start">
                                                    <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'warning.main', mt: '6px', flex: 'none' }} />
                                                    <Typography variant="body2">
                                                        {account.open_orders === 1 ? '1 orden abierta sigue' : `${account.open_orders} órdenes abiertas siguen`} con esta cuenta. La agencia ve «pide la cuenta a la vendedora».
                                                        {!isAdmin && ' Pídele al Admin que las pase a otra cuenta.'}
                                                    </Typography>
                                                </Stack>
                                                {isAdmin && (
                                                    <Button size="small" variant="outlined" onClick={() => setMoving(account)} sx={{ mt: 1, textTransform: 'none', borderRadius: 2 }}>
                                                        Pasar sus órdenes abiertas a otra cuenta
                                                    </Button>
                                                )}
                                            </Box>
                                        )}

                                        <Divider sx={{ my: 2 }} />

                                        <Stack spacing={1.5}>
                                            {account.details?.map((detail, idx) => (
                                                <Box key={idx}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                        {detail.label}
                                                    </Typography>
                                                    <Typography variant="body2" fontWeight="medium">
                                                        {detail.value}
                                                    </Typography>
                                                </Box>
                                            ))}
                                        </Stack>
                                    </CardContent>
                                    <CardActions sx={{ justifyContent: 'flex-end', p: 2, pt: 0 }}>
                                        <IconButton color="primary" onClick={() => handleOpenDialog(account)}>
                                            <EditRounded />
                                        </IconButton>
                                        {/* Plan «.236» (datos-2): una cuenta que ya recibió pagos solo se apaga */}
                                        {isAdmin && account.used === false && (
                                            <IconButton color="error" aria-label="Borrar cuenta" onClick={() => handleDelete(account)}>
                                                <DeleteRounded />
                                            </IconButton>
                                        )}
                                    </CardActions>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}

                {/* Create/Edit Dialog */}
                <Dialog
                    open={dialogOpen}
                    onClose={handleCloseDialog}
                    maxWidth="sm"
                    fullWidth
                    PaperProps={{
                        sx: { borderRadius: 4, p: 1 }
                    }}
                >
                    <DialogTitle sx={{ fontWeight: 'bold' }}>
                        {selectedAccount ? 'Editar Cuenta' : 'Nueva Cuenta de Pago'}
                    </DialogTitle>
                    <DialogContent>
                        <Stack spacing={3} sx={{ mt: 1 }}>
                            <TextField
                                label="Nombre de la Cuenta"
                                fullWidth
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Ej. Zelle, Banesco, Binance"
                            />

                            <FormControl fullWidth>
                                <InputLabel>Icono</InputLabel>
                                <Select
                                    value={formData.icon}
                                    label="Icono"
                                    onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                                >
                                    {ICON_OPTIONS.map((opt) => (
                                        <MenuItem key={opt.value} value={opt.value}>
                                            <Stack direction="row" alignItems="center" spacing={1}>
                                                {opt.icon}
                                                <span>{opt.label}</span>
                                            </Stack>
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                <FormControl fullWidth>
                                    <InputLabel>Método de pago</InputLabel>
                                    <Select
                                        value={formData.method}
                                        label="Método de pago"
                                        onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                                    >
                                        <MenuItem value=""><em>Ninguno</em></MenuItem>
                                        {Object.entries(options.methods).map(([value, label]) => (
                                            <MenuItem key={value} value={value}>{label}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <FormControl fullWidth sx={{ maxWidth: { sm: 140 } }}>
                                    <InputLabel>Moneda</InputLabel>
                                    <Select
                                        value={formData.currency}
                                        label="Moneda"
                                        onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                                    >
                                        <MenuItem value=""><em>Ninguna</em></MenuItem>
                                        {options.currencies.map((c) => (
                                            <MenuItem key={c} value={c}>{c}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Stack>

                            <Autocomplete
                                freeSolo
                                options={options.sources}
                                inputValue={formData.statement_source_name}
                                onInputChange={(_, value) => setFormData((f) => ({ ...f, statement_source_name: value }))}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        label="Extracto donde se verifica"
                                        placeholder="Ej. Banesco, Binance"
                                        helperText="El banco o la plataforma de la que se sube el extracto. Si dos cuentas llegan al mismo banco (pago móvil y transferencia), pon el mismo nombre."
                                    />
                                )}
                            />

                            <Box>
                                <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                    Detalles de la Cuenta
                                    <IconButton size="small" color="primary" onClick={handleAddDetail}>
                                        <AddRounded fontSize="small" />
                                    </IconButton>
                                </Typography>
                                <Stack spacing={2}>
                                    {formData.details.map((detail, index) => (
                                        <Stack direction="row" spacing={1} key={index} alignItems="center">
                                            <TextField
                                                label="Etiqueta"
                                                size="small"
                                                value={detail.label}
                                                onChange={(e) => handleDetailChange(index, 'label', e.target.value)}
                                                placeholder="Ej. Correo, Titular"
                                                sx={{ flex: 1 }}
                                            />
                                            <TextField
                                                label="Valor"
                                                size="small"
                                                value={detail.value}
                                                onChange={(e) => handleDetailChange(index, 'value', e.target.value)}
                                                placeholder="Ej. pagos@empresa.com"
                                                sx={{ flex: 2 }}
                                            />
                                            <IconButton
                                                color="error"
                                                size="small"
                                                onClick={() => handleRemoveDetail(index)}
                                                disabled={formData.details.length === 1 && index === 0}
                                            >
                                                <DeleteRounded fontSize="small" />
                                            </IconButton>
                                        </Stack>
                                    ))}
                                </Stack>
                            </Box>

                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={formData.is_active}
                                        onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                    />
                                }
                                label="Cuenta Activa"
                            />
                            {formData.method === PAGO_MOVIL_KIND && (
                                <Box>
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                checked={formData.takes_orders}
                                                onChange={(e) => setFormData({ ...formData, takes_orders: e.target.checked })}
                                            />
                                        }
                                        label="Recibe órdenes nuevas"
                                    />
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                        Las órdenes con pago móvil se reparten entre las cuentas que reciben: cada una va a la que menos bolívares lleva hoy.
                                        Apágalo para pausar esta cuenta sin desactivarla. Pon en los detalles, en este orden, lo que el cliente necesita para pagar
                                        (Banco, Teléfono, Cédula, Titular): así sale en la plantilla de la agencia.
                                    </Typography>
                                </Box>
                            )}
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ p: 3 }}>
                        <Button onClick={handleCloseDialog} color="inherit" sx={{ fontWeight: 'bold' }}>
                            Cancelar
                        </Button>
                        <Button
                            onClick={handleSave}
                            variant="contained"
                            disabled={loading}
                            sx={{
                                borderRadius: 3,
                                px: 4,
                                fontWeight: 'bold'
                            }}
                        >
                            {loading ? 'Guardando...' : 'Guardar'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {moving && (
                    <MoveOrdersDialog account={moving} accounts={accounts} onClose={() => setMoving(null)}
                        onDone={() => { setMoving(null); loadAccounts(); }} />
                )}
            </Box>
        </PageLayout>
    );
};

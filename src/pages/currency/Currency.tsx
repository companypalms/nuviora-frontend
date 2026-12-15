import { Box, Grid, Toolbar, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { ButtonCustom, TextFieldCustom } from "../../components/custom";
import { Loading } from "../../components/ui/content/Loading";
import { PageLayout } from "../../components/ui/SectionTabsPage";
import { useUserStore } from "../../store/user/UserStore";
import { NumericFormat } from "react-number-format";
import { request } from "../../common/request";
import { IResponse } from "../../interfaces/response-type";
import { toast } from "react-toastify";
import { Form, Formik } from "formik";
import { RateBigChange, RateConfirmDialog } from "../../components/rates/RateConfirmDialog";

interface CurrencyState {
    bcv_usd: number | null;
    bcv_eur: number | null;
    binance_usd: number | null;
    updated_at?: string | null;
    has_values?: boolean;
}

const initialFormValues = {
    bcv_usd: 0,
    bcv_eur: 0,
    binance_usd: 0,
};

/** Plan «.236» (dinero-5): el número de un campo (llega como 360 o como "Bs 360.00"); vacío o 0 no se puede guardar. */
const rateOf = (value: unknown): number => Number(String(value ?? "").replace("Bs ", "").trim() || 0);
const isZero = (value: unknown) => !(rateOf(value) > 0);

export const Currency = ({ isEmbedded }: { isEmbedded?: boolean }) => {
    const user = useUserStore((state) => state.user);
    const validateToken = useUserStore((state) => state.validateToken);

    const [currency, setCurrency] = useState<CurrencyState>({
        bcv_usd: null,
        bcv_eur: null,
        binance_usd: null,
        updated_at: null,
        has_values: false,
    });
    const [loading, setLoading] = useState(false);

    const validarSesion = async () => {
        const result = await validateToken();
        if (!result.status) return (window.location.href = "/");
    };

    const getCurrency = async () => {
        setLoading(true);
        try {
            const { status, response }: IResponse = await request("/currency", "GET");
            if (status === 200) {
                const { data } = await response.json();
                console.log({ data })
                setCurrency({
                    bcv_usd: data.bcv_usd.value ?? null,
                    bcv_eur: data.bcv_eur.value ?? null,
                    binance_usd: data.binance_usd.value ?? null,
                    updated_at: data.updated_at ?? null,
                    has_values: data.has_values ?? false,
                });
            } else {
                toast.error("No se logró obtener las tasas");
            }
        } catch (err) {
            console.error(err);
            toast.error("No se logró conectar con el servidor");
        } finally {
            setLoading(false);
        }
    };

    // Plan «.236» (dinero-5): una tasa que salta más de un 5 % espera el «¿Seguro?» antes de guardarse
    const [pending, setPending] = useState<{ body: URLSearchParams; changes: RateBigChange[]; resetForm: () => void } | null>(null);
    const [saving, setSaving] = useState(false);

    const onSubmit = async (values: typeof initialFormValues, resetForm: () => void) => {
        const body = new URLSearchParams();
        body.append("bcv_usd", String(values.bcv_usd).replace('Bs ', ''));
        body.append("bcv_eur", String(values.bcv_eur).replace('Bs ', ''));
        body.append("binance_usd", String(values.binance_usd).replace('Bs ', ''));
        await send(body, resetForm);
    };

    const send = async (body: URLSearchParams, resetForm: () => void) => {
        setSaving(true);
        try {
            const { status, response }: IResponse = await request("/currency", "POST", body);
            if (status === 200) {
                const { data } = await response.json();
                setCurrency({
                    bcv_usd: data.bcv_usd?.value ?? null,
                    bcv_eur: data.bcv_eur?.value ?? null,
                    binance_usd: data.binance_usd?.value ?? null,
                    updated_at: data.updated_at ?? null,
                    has_values: true,
                });
                toast.success("Tasas actualizadas correctamente");
                setPending(null);
                resetForm();
            } else if (status === 422) {
                const json = await response.json().catch(() => ({}));
                if (json.code === "big_change" && Array.isArray(json.changes)) {
                    setPending({ body, changes: json.changes, resetForm });
                } else {
                    // el mensaje del servidor («La tasa tiene que ser mayor que 0.»), no uno genérico
                    const first = json.errors ? (Object.values(json.errors)[0] as string[] | undefined)?.[0] : undefined;
                    toast.error(first ?? json.message ?? "No se logró actualizar las tasas");
                }
            } else {
                toast.error("No se logró actualizar las tasas");
            }
        } catch (err) {
            console.error(err);
            toast.error("No se logró conectar con el servidor");
        } finally {
            setSaving(false);
        }
    };

    /** «Sí, guardar»: lo mismo, con confirm=1. */
    const confirmPending = () => {
        if (!pending) return;
        const body = new URLSearchParams(pending.body);
        body.set("confirm", "1");
        send(body, pending.resetForm);
    };

    useEffect(() => {
        validarSesion();
        getCurrency();
    }, []);

    if (!user.token) return <Loading />;

    const isToday =
        currency.updated_at &&
        new Date(currency.updated_at).toDateString() === new Date().toDateString();

    return (
        <PageLayout isEmbedded={isEmbedded}>
            <Toolbar />
            <Typography fontWeight={"bold"} variant="h4">
                Tasas de cambio
            </Typography>
            <Typography color={"text.secondary"} variant="body1">
                Aquí puedes cambiar los valores de las tasas (BCV EUR, Dólar BCV y Dólar Binance)
                y consultar el valor actual.
            </Typography>

            {/* Panel de tasas actuales */}
            <Box
                sx={{
                    mt: 2,
                    width: "100%",
                    display: "flex",
                    flexFlow: "column wrap",
                    justifyContent: "flex-start",
                    alignItems: "flex-start",
                    p: 2,
                }}
            >
                <Box
                    sx={{
                        width: "100%",
                        mt: 1,
                        p: 2,
                        boxShadow: `0 8px 16px ${user.color}20`,
                        borderRadius: 2,
                        background: (theme) =>
                            theme.palette.mode === "dark" ? `${user.color}20` : "#FFF",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                    }}
                >
                    <Typography variant="h5" fontWeight={"bold"}>
                        Tasas actuales
                    </Typography>

                    {loading ? (
                        <Loading />
                    ) : currency.has_values ? (
                        <>
                            <Typography>
                                <b>Dólar BCV:</b> Bs. {currency.bcv_usd}
                            </Typography>
                            <Typography>
                                <b>Euro BCV:</b> Bs. {currency.bcv_eur}
                            </Typography>
                            <Typography>
                                <b>Dólar Binance:</b> Bs. {currency.binance_usd}
                            </Typography>
                            {currency.updated_at && (
                                <Typography
                                    variant="subtitle2"
                                    color={isToday ? "success.main" : "warning.main"}
                                >
                                    {`${isToday ? "✅" : "⚠️"} Actualizado el ${new Date(
                                        currency.updated_at
                                    ).toLocaleDateString("es-ES", {
                                        day: "numeric",
                                        month: "long",
                                        year: "numeric",
                                    })}`}
                                </Typography>
                            )}
                        </>
                    ) : (
                        <Typography color="text.secondary">
                            Aún no has configurado tasas. Crea las primeras abajo 👇
                        </Typography>
                    )}
                </Box>
            </Box>

            {/* Formulario para actualizar */}
            <Box
                sx={{
                    width: "100%",
                    display: "flex",
                    flexFlow: "column wrap",
                    justifyContent: "flex-start",
                    alignItems: "flex-start",
                    p: 2,
                }}
            >
                <Box
                    sx={{
                        width: "100%",
                        mt: 1,
                        p: 2,
                        gap: 2,
                        boxShadow: `0 8px 16px ${user.color}20`,
                        borderRadius: 2,
                        background: (theme) =>
                            theme.palette.mode === "dark" ? `${user.color}20` : "#FFF",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                    }}
                >
                    <Typography variant="h5" fontWeight={"bold"}>
                        Actualizar valores
                    </Typography>

                    <Formik
                        enableReinitialize
                        initialValues={{
                            bcv_usd: currency.bcv_usd ?? 0,
                            bcv_eur: currency.bcv_eur ?? 0,
                            binance_usd: currency.binance_usd ?? 0,
                        }}
                        onSubmit={(values, { resetForm }) =>
                            onSubmit(values, () => resetForm({ values }))
                        }
                    >
                        {({ values, handleChange, handleSubmit }) => (
                            <Form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSubmit();
                                }}
                            >
                                <Grid container spacing={2}>
                                    <Grid size={{ xs: 12, md: 4 }}>
                                        <NumericFormat
                                            customInput={TextFieldCustom}
                                            size="small"
                                            value={values.bcv_usd}
                                            error={isZero(values.bcv_usd)}
                                            helperText={isZero(values.bcv_usd) ? "No puede ser 0" : undefined}
                                            label="Dólar BCV (Bs)"
                                            name="bcv_usd"
                                            decimalScale={2}
                                            fixedDecimalScale
                                            prefix={"Bs "}
                                            allowNegative={false}
                                            valueIsNumericString={false}
                                            thousandSeparator={false}
                                            onChange={handleChange}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 12, md: 4 }}>
                                        <NumericFormat
                                            customInput={TextFieldCustom}
                                            size="small"
                                            value={values.bcv_eur}
                                            error={isZero(values.bcv_eur)}
                                            helperText={isZero(values.bcv_eur) ? "No puede ser 0" : undefined}
                                            label="Euro BCV (Bs)"
                                            name="bcv_eur"
                                            decimalScale={2}
                                            fixedDecimalScale
                                            prefix={"Bs "}
                                            allowNegative={false}
                                            valueIsNumericString={false}
                                            thousandSeparator={false}
                                            onChange={handleChange}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 12, md: 4 }}>
                                        <NumericFormat
                                            customInput={TextFieldCustom}
                                            size="small"
                                            value={values.binance_usd}
                                            error={isZero(values.binance_usd)}
                                            helperText={isZero(values.binance_usd) ? "No puede ser 0" : undefined}
                                            label="Dólar Binance (Bs)"
                                            name="binance_usd"
                                            decimalScale={2}
                                            fixedDecimalScale
                                            prefix={"Bs "}
                                            allowNegative={false}
                                            valueIsNumericString={false}
                                            thousandSeparator={false}
                                            onChange={handleChange}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 12 }}>
                                        <ButtonCustom type="submit" variant="contained"
                                            disabled={saving || isZero(values.bcv_usd) || isZero(values.bcv_eur) || isZero(values.binance_usd)}>
                                            Actualizar tasas
                                        </ButtonCustom>
                                    </Grid>
                                </Grid>
                            </Form>
                        )}
                    </Formik>
                </Box>
            </Box>
            {pending && (
                <RateConfirmDialog changes={pending.changes} saving={saving} onConfirm={confirmPending} onClose={() => setPending(null)} />
            )}
        </PageLayout>
    );
};

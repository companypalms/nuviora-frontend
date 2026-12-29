import { FC, useEffect, useMemo, useState } from "react";
import {
    Avatar, Box, Dialog, DialogActions, DialogContent, DialogTitle,
    IconButton, List, ListItem, ListItemAvatar, ListItemText,
    Pagination, TextField, CircularProgress, Chip, Tooltip, ListItemButton
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { ButtonCustom } from "../custom";
import { request } from "../../common/request";
import { IResponse } from "../../interfaces/response-type";
import { toast } from "react-toastify";
import { useDebounce } from "../../hooks/useDebounce";

interface Props {
    open: boolean;
    onClose: () => void;
    onPick?: (product: any) => void; // callback si seleccionas uno
    /** Buscando dentro de un pedido: dice lo que hay para ese pedido, no la suma de todas las agencias (dueño, 29/12/2026, #58996) */
    orderId?: number;
}

export const ProductSearchDialog: FC<Props> = ({ open, onClose, onPick, orderId }) => {
    const [query, setQuery] = useState("");
    const [rows, setRows] = useState<any[]>([]);
    const [meta, setMeta] = useState<{ current_page: number; last_page: number; total: number } | null>(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);

    const debounced = useDebounce(query, 400);

    const fetchData = async (p = 1, q = "") => {
        setLoading(true);
        try {
            const url = `/products?search=${encodeURIComponent(q)}&page=${p}${orderId ? `&order_id=${orderId}` : ""}`;
            const { status, response }: IResponse = await request(url, "GET");
            if (status) {
                const data = await response.json();
                setRows(data.data ?? []);
                setMeta(data.meta ?? null);
            } else {
                toast.error("No se pudieron cargar los productos ❌");
            }
        } catch {
            toast.error("Error cargando productos 🚨");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            setPage(1);
            fetchData(1, debounced);
        }
    }, [open, debounced]);

    useEffect(() => {
        if (open) fetchData(page, debounced);
    }, [page]);

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Buscar productos
                <IconButton onClick={onClose}><CloseRoundedIcon /></IconButton>
            </DialogTitle>

            <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <TextField
                    autoFocus
                    placeholder="Buscar por nombre o SKU…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    InputProps={{ startAdornment: <SearchRoundedIcon sx={{ mr: 1 }} /> }}
                />

                {loading ? (
                    <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <List dense>
                        {rows.map((p) => (
                            <ListItem key={p.id} disablePadding>
                                <ListItemButton onClick={() => { onPick?.(p); toast.success("Producto seleccionado ✅"); }}>
                                    <ListItemAvatar>
                                        <Avatar src={p.image || undefined} variant="rounded">
                                            {!p.image && (p.showable_name?.[0] ?? p.name?.[0] ?? p.title?.[0] ?? "P")}
                                        </Avatar>
                                    </ListItemAvatar>
                                    <ListItemText
                                        primary={p.showable_name ?? p.name ?? p.title ?? "Producto"}
                                        secondary={
                                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                {p.description && (
                                                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', opacity: 0.8, fontStyle: 'italic', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                                        {p.description}
                                                    </Box>
                                                )}
                                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                                                    {p.sku && <Chip size="small" variant="outlined" label={`SKU: ${p.sku}`} />}
                                                    {typeof p.price !== "undefined" && <Chip size="small" color="primary" variant="outlined" label={`Precio: $${p.price}`} />}
                                                    {orderId ? (typeof p.available_here === "number" && <Chip size="small" color={p.available_here > 0 ? "success" : "error"} variant="outlined"
                                                        label={`Para este pedido: ${p.available_here}${p.available_here > 0 && p.variants?.some((v: { is_active?: boolean }) => v.is_active) ? " (según la talla)" : ""}`} />)
                                                        : typeof p.available_now !== "undefined" && <Chip size="small" color={p.available_now > 0 ? "success" : "error"} variant="outlined" label={`Libres para vender: ${p.available_now}`} />}
                                                </Box>
                                                {p.inventories && p.inventories.length > 0 && (
                                                    <Box sx={{ mt: 0.5, p: 0.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                                                        <Box component="span" sx={{ fontSize: '0.7rem', fontWeight: 'bold', display: 'block', mb: 0.5 }}>Otros Almacenes (Prueba):</Box>
                                                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                                                            {p.inventories.map((inv: any) => (
                                                                <Chip key={inv.id} size="small" variant="outlined" label={`${inv.warehouse?.name || 'Almacén'}: ${inv.quantity}`} />
                                                            ))}
                                                        </Box>
                                                    </Box>
                                                )}
                                            </Box>
                                        }
                                    />
                                </ListItemButton>
                            </ListItem>
                        ))}
                        {rows.length === 0 && (
                            <Box sx={{ p: 2, textAlign: "center" }}>
                                {debounced ? "Sin resultados" : "Escribe para buscar…"}
                            </Box>
                        )}
                    </List>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, justifyContent: "space-between" }}>
                <Box />
                <Pagination
                    page={meta?.current_page ?? 1}
                    count={meta?.last_page ?? 1}
                    onChange={(_, p) => setPage(p)}
                />
            </DialogActions>
        </Dialog>
    );
};

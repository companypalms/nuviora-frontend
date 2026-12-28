import { FC, useEffect, useState } from "react";
import { Box } from "@mui/material";
import { NotificationsActiveRounded } from "@mui/icons-material";
import { TypographyCustom } from "../custom";
import { serverTime, veTime } from "../../lib/serverTime";

const LONGEST = 24 * 60 * 60 * 1000;

/** «R: 15:00» en la tarjeta del pedido, en hora de Venezuela: azul hasta esa hora y rojo después, sin tener que recargar. */
export const ReminderMark: FC<{ at: string }> = ({ at }) => {
    const [now, setNow] = useState(Date.now);
    const left = serverTime(at) - now;

    useEffect(() => {
        if (!(left > 0)) return;
        const timer = setTimeout(() => setNow(Date.now()), Math.min(left, LONGEST) + 50);
        return () => clearTimeout(timer);
    }, [left]);

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', mt: 1, gap: 1 }}>
            <TypographyCustom variant="caption" sx={{
                color: left < 0 ? 'error.main' : 'info.main',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: 0.5
            }}>
                <NotificationsActiveRounded fontSize="small" sx={{
                    animation: left < 0 ? 'pulse 1.5s infinite' : 'none',
                    '@keyframes pulse': {
                        '0%': { transform: 'scale(1)' },
                        '50%': { transform: 'scale(1.2)' },
                        '100%': { transform: 'scale(1)' },
                    }
                }} />
                R: {veTime(at)}
            </TypographyCustom>
        </Box>
    );
};

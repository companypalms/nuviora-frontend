// src/components/finance/RiderPayoutsWithoutAccount.tsx
// .250 (dinero-13, logística propia; dueño 14/12/2026): «Pagos a repartidores sin cuenta» en Finanzas › «Caja». Lo que
// la operadora les pagó a los repartidores propios («Logística propia» › «Pagos») no sale de la caja hasta que el Admin dice
// de qué cuenta salió (nunca euros; en bolívares, los Bs que salieron, o a la tasa Binance de ahora). Una vez con cuenta no se
// quita: si fue un error, se compensa con una «Transferencia entre cuentas» (o un «Cambio de moneda») de la cuenta de donde
// salió de verdad a la elegida, que es interna (un «Ajuste de saldo» saldría como entrada y salida del negocio). La operadora
// paga igual que antes. Con el diseño nuevo, igual que «Vueltos sin cuenta».
import React, { FC, useState } from "react";
import { AccountPickDialog, MissingList, MissingRow } from "./ChangesWithoutAccount";
import { FinanceOptions, RiderPayoutWithoutAccount, dayMonth, money } from "./finance";

export const RiderPayoutsWithoutAccount: FC<{ payouts: RiderPayoutWithoutAccount[]; options: FinanceOptions; onSaved: () => void }> = ({ payouts, options, onSaved }) => {
    const [editing, setEditing] = useState<RiderPayoutWithoutAccount | null>(null);
    const text = (p: RiderPayoutWithoutAccount) =>
        `Pago a ${p.rider} · ${money(p.amount_usd)} · ${p.method_label} · el ${dayMonth(p.pay_date)}${p.center ? ` (${p.center})` : ""}`;

    return (
        <>
            <MissingList title="Pagos a repartidores sin cuenta" count={payouts.length}
                hint="Lo que la operadora les pagó a los repartidores. No sale de la caja hasta que digas de qué cuenta salió.">
                {payouts.map((p) => <MissingRow key={p.id} text={text(p)} onPick={() => setEditing(p)} label={`Poner cuenta al pago a ${p.rider} del ${dayMonth(p.pay_date)}`} />)}
            </MissingList>
            {editing && (
                <AccountPickDialog
                    title="¿De qué cuenta salió el pago?"
                    intro={`${text(editing)}.`}
                    bsHelp="Si lo dejas vacío, se usa la tasa Binance de hoy y queda fija."
                    footnote="Si te equivocas de cuenta, se corrige con una «Transferencia entre cuentas» de la cuenta de donde salió de verdad a la que elegiste (o un «Cambio de moneda», si son monedas distintas)."
                    url={`/finance/rider-payouts/${editing.id}/account`}
                    options={options}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); onSaved(); }}
                />
            )}
        </>
    );
};

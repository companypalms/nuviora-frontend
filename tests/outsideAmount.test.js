import assert from "node:assert/strict";
import { test } from "node:test";
import { readAmount } from "../src/components/agency-closures/amount.ts";

test("el monto pagado por fuera se lee como se escribe aquí, y lo dudoso no pasa", () => {
    for (const [text, value] of [["1.500,50", 1500.5], ["1,500.50", 1500.5], ["45,000.50", 45000.5], ["1500,5", 1500.5], ["1500.50", 1500.5], ["1.500", 1500], ["420", 420], [" 420,00 ", 420]]) {
        assert.equal(readAmount(text), value, text);
    }
    for (const text of ["", "0.500", "1,2,3", "1.500,505", "abc", "-5", "1e5"]) assert.ok(Number.isNaN(readAmount(text)), text);
});

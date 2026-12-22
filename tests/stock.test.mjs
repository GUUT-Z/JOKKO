import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/utils/stock.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const stock = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("les seuils de stock restent exacts aux bornes", () => {
    const cases = [
        [0, "Rupture de stock"],
        [1, "Stock critique"],
        [5, "Stock critique"],
        [6, "Stock faible"],
        [20, "Stock faible"],
        [21, "En stock"],
    ];
    for (const [quantity, expected] of cases) assert.equal(stock.getStockStatus(quantity), expected, `quantité ${quantity}`);
});

test("les alertes s’arrêtent au-dessus du seuil 20", () => {
    assert.equal(stock.getStockAlert(0), "Rupture de stock");
    assert.equal(stock.getStockAlert(5), "Stock critique");
    assert.equal(stock.getStockAlert(20), "Stock faible");
    assert.equal(stock.getStockAlert(21), null);
});

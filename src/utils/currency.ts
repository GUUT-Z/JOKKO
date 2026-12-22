export function parsePrice(price: string) {
    const digits = price.replace(/[^0-9]/g, "");
    return Number(digits) || 0;
}

export function formatCurrency(amount: number) {
    return `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
}

export interface Product {
    id: number;
    name: string;
    category: string;
    stock: number;
    price: string;
    status: string;
}

export const initialProducts: Product[] = [
    {
        id: 1,
        name: "Riz parfumé",
        category: "Alimentaire",
        stock: 150,
        price: "15 000 FCFA",
        status: "En stock",
    },
    {
        id: 2,
        name: "Huile végétale",
        category: "Alimentaire",
        stock: 3,
        price: "8 500 FCFA",
        status: "Stock critique",
    },
    {
        id: 3,
        name: "Sucre",
        category: "Alimentaire",
        stock: 42,
        price: "7 000 FCFA",
        status: "En stock",
    },
];
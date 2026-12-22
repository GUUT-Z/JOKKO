import { z } from "zod";

export const productSchema = z.object({
    id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    name: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(60),
    stock: z.number().int().min(0).max(1_000_000_000),
    price: z.string().trim().min(1).max(40),
});

export interface Product {
    id: number;
    name: string;
    category: string;
    stock: number;
    price: string;
}

export const initialProducts: Product[] = [
    {
        id: 1,
        name: "Riz parfumé",
        category: "Alimentaire",
        stock: 150,
        price: "15 000 FCFA",
    },
    {
        id: 2,
        name: "Huile végétale",
        category: "Alimentaire",
        stock: 3,
        price: "8 500 FCFA",
    },
    {
        id: 3,
        name: "Sucre",
        category: "Alimentaire",
        stock: 42,
        price: "7 000 FCFA",
    },
];
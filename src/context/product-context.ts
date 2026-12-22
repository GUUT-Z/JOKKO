import { createContext } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Product } from "../data/products";

export interface ProductContextType {
    products: Product[];
    setProducts: Dispatch<SetStateAction<Product[]>>;
}

export const ProductContext = createContext<ProductContextType | undefined>(
    undefined
);

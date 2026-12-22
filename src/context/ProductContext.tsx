import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { initialProducts, productSchema, type Product } from "../data/products";
import { ProductContext } from "./product-context";
import { readStoredArray, writeStoredArray } from "../utils/storage";

export function ProductProvider({
    children,
}: {
    children: ReactNode;
}) {
    const [products, setProducts] = useState<Product[]>(() => {
        return readStoredArray("products", productSchema, initialProducts);
    });

    useEffect(() => {
        writeStoredArray("products", productSchema, products);
    }, [products]);

    return (
        <ProductContext.Provider value={{ products, setProducts }}>
            {children}
        </ProductContext.Provider>
    );
}

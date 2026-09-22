import React, { createContext, useContext, useState } from "react";
import { initialProducts, type Product } from "../data/products";

interface ProductContextType{
    products: Product[];
    setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
}

const ProductContext = createContext<ProductContextType | undefined>(
    undefined
);

export function ProductProvider({
    children,
}:{
    children: React.ReactNode;
})  {
    const [products, setProducts]=
    useState<Product[]>(initialProducts);
    return(
        <ProductContext.Provider value= {{ products, setProducts}}>
            {children}
        </ProductContext.Provider>
    );
}

export function useProducts(){
    const context = useContext(ProductContext);
    if(!context){
        throw new Error(
            "useProducts doit être utilisé dans ProductProvider"
        );
    }
    return context;
}
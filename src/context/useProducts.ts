import { useContext } from "react";
import { ProductContext } from "./product-context";

export function useProducts() {
    const context = useContext(ProductContext);

    if (!context) {
        throw new Error(
            "useProducts doit être utilisé dans ProductProvider"
        );
    }

    return context;
}

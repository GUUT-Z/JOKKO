export function getStockStatusStyle(stock: number){
    
    const status = getStockStatus(stock);
    if (status === "En stock") {
        return "bg-emerald-50 text-emerald-600";
    }

    if (status === "Stock faible") {
        return "bg-amber-50 text-amber-600";
    }

    if (status === "Stock critique") {
        return "bg-red-50 text-red-600";
    }

    if (status === "Rupture de stock") {
        return "bg-red-100 text-red-700";
    }

    return "bg-slate-100 text-slate-600";

}
export function getStockStatus(stock: number){
    if(stock === 0)
    {
        return "Rupture de stock";
    }
    if(stock <= 5)
    {
        return "Stock critique";
    }
    if(stock <= 20)
    {
        return "Stock faible";
    }
    return "En stock";
}

export function getStockAlert(stock: number){
    if(stock === 0)
    {
        return "Rupture de stock";
    }
    if(stock <= 5)
    {
        return "Stock critique";
    }
    if(stock <= 20)
    {
        return "Stock faible";
    }
    return null;
}

export function getStockAlertStyle(stock: number){
    if(stock === 0)
    {
        return{
            container: "bg-red-100",
            title: "text-red-900",
            description: "text-red-800",
        };
    }
    if(stock <= 5){
        return{
            container: "bg-red-50",
            title: "text-red-800",
            description: "text-red-700",
        };
    }

    if(stock <= 20){
        return{
            container: "bg-amber-50",
            title: "text-amber-800",
            description: "text-amber-700",
        };
    }

    return{
        container: "bg-slate-50",
        title: "text-slate-800",
        description: "text-slate-600",
    };
}



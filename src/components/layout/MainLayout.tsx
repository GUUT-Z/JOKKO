import {Outlet} from "react-router-dom";
import Sidebar from "./Sidebar";

function MainLayout(){
    return(
        <div className="min-h-screen bg-slate-950">
            <Sidebar />
            <main className="ml-64 min-h-screen">
                <Outlet />
            </main>
        </div>
    );
}
export default MainLayout;